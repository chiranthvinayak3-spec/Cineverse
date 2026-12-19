package com.cineverse.service;

import com.cineverse.dto.BookingDtos.BookingResponse;
import com.cineverse.dto.BookingDtos.ConfirmBookingRequest;
import com.cineverse.dto.BookingDtos.SnackSelectionItem;
import com.cineverse.entity.*;
import com.cineverse.exception.ApiException;
import com.cineverse.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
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
    private final ConcessionItemRepository concessionItemRepository;
    private final CouponRepository couponRepository;
    private final WaitlistEntryRepository waitlistEntryRepository;
    private final SimpMessagingTemplate messagingTemplate;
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
                          ConcessionItemRepository concessionItemRepository,
                          CouponRepository couponRepository,
                          WaitlistEntryRepository waitlistEntryRepository,
                          SimpMessagingTemplate messagingTemplate,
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
        this.concessionItemRepository = concessionItemRepository;
        this.couponRepository = couponRepository;
        this.waitlistEntryRepository = waitlistEntryRepository;
        this.messagingTemplate = messagingTemplate;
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

        // Optional snacks & combos
        BigDecimal snackAmount = BigDecimal.ZERO;
        List<String> snackParts = new ArrayList<>();
        if (req.snackItems() != null) {
            for (SnackSelectionItem si : req.snackItems()) {
                if (si.quantity() <= 0) continue;
                int qty = Math.min(si.quantity(), 10);
                ConcessionItem item = concessionItemRepository.findById(si.itemId())
                        .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Snack item not found"));
                BigDecimal lineTotal = item.getPrice().multiply(BigDecimal.valueOf(qty));
                snackAmount = snackAmount.add(lineTotal);
                snackParts.add(qty + "x " + item.getName());
            }
        }
        snackAmount = snackAmount.setScale(2, RoundingMode.HALF_UP);
        String snackSummary = snackParts.isEmpty() ? null : String.join(", ", snackParts);

        BigDecimal preDiscountTotal = subtotal.add(convenienceFee).add(taxAmount).add(snackAmount);

        // Optional promo coupon
        BigDecimal discountAmount = BigDecimal.ZERO;
        String appliedCoupon = null;
        if (req.couponCode() != null && !req.couponCode().isBlank()) {
            Coupon coupon = couponRepository.findByCodeIgnoreCaseAndActiveTrue(req.couponCode().trim())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid or inactive coupon code."));
            if (coupon.getExpiryDate() != null && coupon.getExpiryDate().isBefore(LocalDate.now())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Coupon " + coupon.getCode() + " has expired.");
            }
            if (coupon.getMinOrderAmount() != null && preDiscountTotal.compareTo(coupon.getMinOrderAmount()) < 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Minimum order ₹" + coupon.getMinOrderAmount() + " required for " + coupon.getCode() + ".");
            }
            if ("PERCENT".equalsIgnoreCase(coupon.getDiscountType())) {
                discountAmount = preDiscountTotal.multiply(coupon.getDiscountValue())
                        .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
                if (coupon.getMaxDiscountAmount() != null && discountAmount.compareTo(coupon.getMaxDiscountAmount()) > 0) {
                    discountAmount = coupon.getMaxDiscountAmount();
                }
            } else {
                discountAmount = coupon.getDiscountValue();
            }
            if (discountAmount.compareTo(preDiscountTotal) > 0) {
                discountAmount = preDiscountTotal;
            }
            appliedCoupon = coupon.getCode().toUpperCase();
        }
        discountAmount = discountAmount.setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalAmount = preDiscountTotal.subtract(discountAmount).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        // Wallet payment deduction if selected
        if ("SIMULATED_WALLET".equalsIgnoreCase(req.paymentMethod())) {
            if (user.getWalletBalance().compareTo(totalAmount) < 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Insufficient Cineverse Wallet balance (₹" + user.getWalletBalance() + "). Choose another payment method.");
            }
            user.setWalletBalance(user.getWalletBalance().subtract(totalAmount).setScale(2, RoundingMode.HALF_UP));
        }
        // Earn 1 loyalty point per ₹20 spent
        int earnedPoints = totalAmount.divide(BigDecimal.valueOf(20), 0, RoundingMode.FLOOR).intValue();
        user.setLoyaltyPoints(user.getLoyaltyPoints() + earnedPoints);
        userRepository.save(user);

        String bookingRef = "CV3D-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String qrPayload = "CINEVERSE3D|" + bookingRef + "|SHOW:" + show.getId() + "|SEATS:" + String.join(",", seatCodes)
                + (snackSummary != null ? "|SNACKS:YES" : "");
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
        booking.setSnackAmount(snackAmount);
        booking.setSnackSummary(snackSummary);
        booking.setCouponCode(appliedCoupon);
        booking.setDiscountAmount(discountAmount);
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
            p.setStatus("REFUNDED_TO_WALLET");
            paymentRepository.save(p);
        });

        // Refund total amount to user's Cineverse Wallet immediately
        User owner = b.getUser();
        owner.setWalletBalance(owner.getWalletBalance().add(b.getTotalAmount()).setScale(2, RoundingMode.HALF_UP));
        userRepository.save(owner);

        // Notify any waitlisted users for this show via WebSocket
        Long showId = b.getShow().getId();
        List<WaitlistEntry> waiting = waitlistEntryRepository.findPendingByShowId(showId);
        if (!waiting.isEmpty()) {
            waiting.forEach(w -> {
                w.setNotified(true);
                waitlistEntryRepository.save(w);
            });
            messagingTemplate.convertAndSend("/topic/shows/" + showId + "/seats",
                    Map.of("showId", showId, "event", "WAITLIST_SEATS_OPEN",
                            "message", "Seats just opened up from a cancellation!", "timestamp", Instant.now().toString()));
        }

        seatLockService.broadcastSeatUpdate(showId, "BOOKING_CANCELLED");
        return mapper.toBookingResponse(b, paymentRepository.findByBookingId(b.getId()).orElse(null));
    }
}
