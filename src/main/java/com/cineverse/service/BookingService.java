package com.cineverse.service;

import com.cineverse.dto.BookingDtos.BookingResponse;
import com.cineverse.dto.BookingDtos.ConfirmBookingRequest;
import com.cineverse.entity.*;
import com.cineverse.exception.ApiException;
import com.cineverse.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;

@Service
public class BookingService {

    private final ShowRepository showRepository;
    private final SeatRepository seatRepository;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;
    private final BookingSeatRepository bookingSeatRepository;
    private final SeatHoldRepository seatHoldRepository;
    private final PaymentRepository paymentRepository;
    private final GroupBookingRepository groupBookingRepository;
    private final QrCodeService qrCodeService;
    private final SeatLockService seatLockService;
    private final DtoMapper mapper;

    @Value("${cineverse.booking.convenience-fee-per-ticket:30.00}")
    private BigDecimal convenienceFeePerTicket;

    @Value("${cineverse.booking.tax-rate:0.18}")
    private BigDecimal taxRate;

    public BookingService(ShowRepository showRepository,
                          SeatRepository seatRepository,
                          UserRepository userRepository,
                          BookingRepository bookingRepository,
                          BookingSeatRepository bookingSeatRepository,
                          SeatHoldRepository seatHoldRepository,
                          PaymentRepository paymentRepository,
                          GroupBookingRepository groupBookingRepository,
                          QrCodeService qrCodeService,
                          SeatLockService seatLockService,
                          DtoMapper mapper) {
        this.showRepository = showRepository;
        this.seatRepository = seatRepository;
        this.userRepository = userRepository;
        this.bookingRepository = bookingRepository;
        this.bookingSeatRepository = bookingSeatRepository;
        this.seatHoldRepository = seatHoldRepository;
        this.paymentRepository = paymentRepository;
        this.groupBookingRepository = groupBookingRepository;
        this.qrCodeService = qrCodeService;
        this.seatLockService = seatLockService;
        this.mapper = mapper;
    }

    @Transactional
    public BookingResponse confirmBooking(ConfirmBookingRequest req, Long userId) {
        Show show = showRepository.findByIdForUpdate(req.showId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Show not found"));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        Instant now = Instant.now();
        seatHoldRepository.deleteExpiredHolds(now);

        List<Seat> seats = seatRepository.findAllById(req.seatIds());
        if (seats.size() != new HashSet<>(req.seatIds()).size() || seats.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid seat selection.");
        }
        if (seats.size() > show.getMaxSeatsPerBooking()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Exceeds maximum allowed seats per booking.");
        }

        Set<Long> bookedSeatIds = bookingSeatRepository.findBookedSeatIdsByShowId(show.getId());
        List<SeatHold> activeHolds = seatHoldRepository.findActiveHoldsByShow(show.getId(), now);
        Map<Long, SeatHold> holdMap = new HashMap<>();
        for (SeatHold h : activeHolds) {
            holdMap.put(h.getSeat().getId(), h);
        }

        BigDecimal subtotal = BigDecimal.ZERO;
        List<String> seatCodes = new ArrayList<>();

        for (Seat seat : seats) {
            if (!seat.getScreen().getId().equals(show.getScreen().getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Seat " + seat.getSeatCode() + " does not belong to this show.");
            }
            if (seat.isBlocked()) {
                throw new ApiException(HttpStatus.CONFLICT, "Seat " + seat.getSeatCode() + " is blocked.");
            }
            if (bookedSeatIds.contains(seat.getId())) {
                throw new ApiException(HttpStatus.CONFLICT, "Seat " + seat.getSeatCode() + " was just booked by someone else.");
            }
            SeatHold hold = holdMap.get(seat.getId());
            if (hold != null && !hold.getUser().getId().equals(userId)) {
                throw new ApiException(HttpStatus.CONFLICT, "Seat " + seat.getSeatCode() + " is currently held by another user.");
            }
            seatCodes.add(seat.getSeatCode());
            subtotal = subtotal.add(seat.getBasePrice().multiply(show.getPriceMultiplier()));
        }

        Collections.sort(seatCodes);
        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
        BigDecimal convenienceFee = convenienceFeePerTicket.multiply(BigDecimal.valueOf(seats.size())).setScale(2, RoundingMode.HALF_UP);
        BigDecimal taxAmount = subtotal.add(convenienceFee).multiply(taxRate).setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalAmount = subtotal.add(convenienceFee).add(taxAmount).setScale(2, RoundingMode.HALF_UP);

        String bookingRef = "CV3D-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String qrPayload = "CINEVERSE3D|" + bookingRef + "|SHOW:" + show.getId() + "|SEATS:" + String.join(",", seatCodes);
        String qrBase64 = qrCodeService.generateQrBase64Png(qrPayload, 280, 280);

        Booking booking = new Booking();
        booking.setBookingReference(bookingRef);
        booking.setUser(user);
        booking.setShow(show);
        if (req.groupBookingId() != null) {
            groupBookingRepository.findById(req.groupBookingId()).ifPresent(gb -> {
                gb.setStatus(GroupBookingStatus.CONFIRMED);
                groupBookingRepository.save(gb);
                booking.setGroupBooking(gb);
            });
        }
        booking.setStatus(BookingStatus.CONFIRMED);
        booking.setSeatSummary(String.join(", ", seatCodes));
        booking.setSubtotalAmount(subtotal);
        booking.setConvenienceFee(convenienceFee);
        booking.setTaxAmount(taxAmount);
        booking.setTotalAmount(totalAmount);
        booking.setQrPayload(qrPayload);
        booking.setQrCodeBase64(qrBase64);
        booking.setConfirmedAt(now);

        Booking savedBooking = bookingRepository.save(booking);

        for (Seat seat : seats) {
            BookingSeat bs = new BookingSeat();
            bs.setBooking(savedBooking);
            bs.setShow(show);
            bs.setSeat(seat);
            bs.setPrice(seat.getBasePrice().multiply(show.getPriceMultiplier()).setScale(2, RoundingMode.HALF_UP));
            bookingSeatRepository.save(bs);
        }

        // Remove user's holds for these seats
        seatHoldRepository.deleteByShowIdAndUserId(show.getId(), userId);

        // Record simulated payment
        Payment payment = new Payment();
        payment.setBooking(savedBooking);
        payment.setPaymentReference("SIM-PAY-" + UUID.randomUUID().toString().substring(0, 10).toUpperCase());
        payment.setAmount(totalAmount);
        payment.setPaymentMethod(req.paymentMethod());
        payment.setStatus("SIMULATED_SUCCESS");
        payment.setSimulated(true);
        paymentRepository.save(payment);

        seatLockService.broadcastSeatUpdate(show.getId(), "SEATS_BOOKED");

        Booking detailed = bookingRepository.findByBookingReferenceDetailed(bookingRef).orElse(savedBooking);
        return mapper.toBookingResponse(detailed, payment);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getUserBookings(Long userId) {
        return bookingRepository.findByUserIdDetailed(userId).stream()
                .map(b -> mapper.toBookingResponse(b, paymentRepository.findByBookingId(b.getId()).orElse(null)))
                .toList();
    }

    @Transactional(readOnly = true)
    public BookingResponse getBookingByReference(String reference, Long userId, boolean isAdmin) {
        Booking b = bookingRepository.findByBookingReferenceDetailed(reference)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        if (!isAdmin && !b.getUser().getId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only view your own bookings.");
        }
        return mapper.toBookingResponse(b, paymentRepository.findByBookingId(b.getId()).orElse(null));
    }

    @Transactional
    public BookingResponse cancelBooking(String reference, Long userId, boolean isAdmin) {
        Booking b = bookingRepository.findByBookingReferenceDetailed(reference)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        if (!isAdmin && !b.getUser().getId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only cancel your own bookings.");
        }
        if (b.isUsed()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot cancel a ticket that has already been checked in.");
        }
        if (b.getStatus() == BookingStatus.CANCELLED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Booking is already cancelled.");
        }
        b.setStatus(BookingStatus.CANCELLED);
        bookingSeatRepository.deleteByBookingId(b.getId());
        bookingRepository.save(b);

        paymentRepository.findByBookingId(b.getId()).ifPresent(p -> {
            p.setStatus("REFUNDED");
            paymentRepository.save(p);
        });

        seatLockService.broadcastSeatUpdate(b.getShow().getId(), "BOOKING_CANCELLED");
        return mapper.toBookingResponse(b, paymentRepository.findByBookingId(b.getId()).orElse(null));
    }
}
