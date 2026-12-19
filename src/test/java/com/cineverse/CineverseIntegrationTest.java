package com.cineverse;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class CineverseIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void fullEndToEndBookingAndAdminVerificationFlow() throws Exception {
        // 1. Public config, cities & location-filtered Indian movies
        mockMvc.perform(get("/api/config/public"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.googleMapsApiKey").exists())
                .andExpect(jsonPath("$.tmdbConfigured").exists());

        mockMvc.perform(get("/api/cities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(11)));

        mockMvc.perform(get("/api/movies").param("city", "London, UK").param("status", "NOW_SHOWING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThan(0)));

        MvcResult moviesRes = mockMvc.perform(get("/api/movies").param("city", "Bengaluru, India").param("status", "NOW_SHOWING"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode movies = objectMapper.readTree(moviesRes.getResponse().getContentAsString());
        assertThat(movies.size()).isGreaterThanOrEqualTo(4);
        long movieId = movies.get(0).get("id").asLong();

        MvcResult showsRes = mockMvc.perform(get("/api/movies/" + movieId + "/shows"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode shows = objectMapper.readTree(showsRes.getResponse().getContentAsString());
        assertThat(shows.size()).isGreaterThan(0);
        long showId = shows.get(0).get("id").asLong();

        // 2. Register Customer A
        MvcResult regA = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Alice Test",
                                "email", "alice.test@cineverse3d.com",
                                "password", "Pass@1234",
                                "phone", "9999999999"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        MockHttpSession sessionA = (MockHttpSession) regA.getRequest().getSession(false);
        assertThat(sessionA).isNotNull();

        // Customer A cannot access admin endpoints
        mockMvc.perform(get("/api/admin/stats").session(sessionA))
                .andExpect(status().isForbidden());

        // 3. Load 3D Auditorium layout
        MvcResult audRes = mockMvc.perform(get("/api/shows/" + showId + "/auditorium").session(sessionA))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode auditorium = objectMapper.readTree(audRes.getResponse().getContentAsString());
        JsonNode seats = auditorium.get("seats");
        assertThat(seats.size()).isGreaterThan(20);
        long seat1 = seats.get(0).get("id").asLong();
        long seat2 = seats.get(1).get("id").asLong();

        // 4. Smart Seat Recommendations
        MvcResult recRes = mockMvc.perform(post("/api/shows/" + showId + "/recommendations")
                        .session(sessionA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("seatCount", 2, "preferredArea", "MIDDLE"))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode recs = objectMapper.readTree(recRes.getResponse().getContentAsString());
        assertThat(recs.size()).isEqualTo(3);

        // 5. Hold seats as Customer A
        mockMvc.perform(post("/api/shows/" + showId + "/holds")
                        .session(sessionA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("seatIds", List.of(seat1, seat2)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.heldSeatIds.length()").value(2));

        // 6. Concurrent User B cannot hold the same seat
        MvcResult loginB = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "alex@cineverse3d.com",
                                "password", "Customer@1234"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        MockHttpSession sessionB = (MockHttpSession) loginB.getRequest().getSession(false);

        mockMvc.perform(post("/api/shows/" + showId + "/holds")
                        .session(sessionB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("seatIds", List.of(seat1)))))
                .andExpect(status().isConflict());

        // 7. Group Booking create & join
        MvcResult grpRes = mockMvc.perform(post("/api/groups")
                        .session(sessionA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("showId", showId, "title", "Test Group"))))
                .andExpect(status().isOk())
                .andReturn();
        String inviteCode = objectMapper.readTree(grpRes.getResponse().getContentAsString()).get("inviteCode").asText();

        mockMvc.perform(post("/api/groups/join/" + inviteCode).session(sessionB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.members.length()").value(2));

        // 8. Confirm Booking & Generate ZXing QR
        MvcResult bookRes = mockMvc.perform(post("/api/bookings/confirm")
                        .session(sessionA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "showId", showId,
                                "seatIds", List.of(seat1, seat2),
                                "paymentMethod", "SIMULATED_UPI"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.qrCodeBase64").isNotEmpty())
                .andReturn();

        String bookingRef = objectMapper.readTree(bookRes.getResponse().getContentAsString())
                .get("bookingReference").asText();

        // 9. Admin login & QR Ticket Verification (first VERIFIED, second ALREADY_USED)
        MvcResult loginAdmin = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "admin@cineverse3d.com",
                                "password", "Admin@1234"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        MockHttpSession sessionAdmin = (MockHttpSession) loginAdmin.getRequest().getSession(false);

        mockMvc.perform(post("/api/admin/verify-ticket")
                        .session(sessionAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("bookingReferenceOrPayload", bookingRef))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VERIFIED"));

        mockMvc.perform(post("/api/admin/verify-ticket")
                        .session(sessionAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("bookingReferenceOrPayload", bookingRef))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ALREADY_USED"));
    }
}
