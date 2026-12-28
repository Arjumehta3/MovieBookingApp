package com.cfs.BMS.service;

import com.cfs.BMS.dto.BookingRequest;
import com.cfs.BMS.dto.BookingResponse;
import com.cfs.BMS.entity.*;
import com.cfs.BMS.enums.BookingStatus;
import com.cfs.BMS.enums.SeatHoldStatus;
import com.cfs.BMS.exception.ConflictException;
import com.cfs.BMS.exception.NotFoundException;
import com.cfs.BMS.exception.SeatAlreadyBookedException;
import com.cfs.BMS.repository.BookingRepository;
import com.cfs.BMS.repository.SeatRepository;
import com.cfs.BMS.repository.ShowSeatRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;

@Service
@RequiredArgsConstructor
public class BookingService {

    private final BookingRepository bookingRepository;
    private final SeatRepository seatRepository;
    private final ShowSeatRepository showSeatRepository;
    private final UserService userService;
    private final ShowService showService;

    /**
     * Create a booking using the show_seats row as the single source of truth.
     * PESSIMISTIC_WRITE locks serialize requests for the same show + seat.
     */
    @Transactional
    public BookingResponse createBooking(BookingRequest request) {
        if (request.getSeatIds() == null || request.getSeatIds().isEmpty()) {
            throw new IllegalArgumentException("seatIds must not be empty");
        }

        Set<Long> distinct = new LinkedHashSet<>(request.getSeatIds());
        if (distinct.size() != request.getSeatIds().size()) {
            throw new IllegalArgumentException("Duplicate seatIds in request");
        }

        UUID key = request.getIdempotencyKey();
        if (key != null) {
            var existing = bookingRepository.findByIdempotencyKey(key);
            if (existing.isPresent()) {
                Booking previous = existing.get();
                if (!previous.getUser().getId().equals(request.getUserId())) {
                    throw new ConflictException("This idempotency key belongs to another booking");
                }
                return BookingResponse.from(previous);
            }
        }

        User user = userService.getUserById(request.getUserId());
        Show show = showService.getShowById(request.getShowId());
        List<Long> seatIds = new ArrayList<>(distinct);

        // This query uses SELECT ... FOR UPDATE. Concurrent requests for the
        // same show/seat wait here; the second request sees BOOKED after the
        // first transaction commits.
        List<ShowSeat> locked = showSeatRepository
                .lockByShowIdAndSeatIds(show.getId(), seatIds);

        // Never fall back to a non-locking booking lookup. Missing inventory
        // must fail closed; migration V3 backfills all existing shows.
        if (locked.size() != seatIds.size()) {
            List<Seat> requestedSeats = seatRepository.findAllById(seatIds);
            if (requestedSeats.size() != seatIds.size()) {
                throw new NotFoundException("Some seats are invalid");
            }
            validateSameScreen(show, requestedSeats);
            throw new ConflictException(
                    "Seat inventory is incomplete for this show. Please refresh the seat map and try again."
            );
        }

        for (ShowSeat showSeat : locked) {
            if (showSeat.getStatus() != SeatHoldStatus.AVAILABLE) {
                throw new SeatAlreadyBookedException(
                        "Seat " + showSeat.getSeat().getSeatNumber() + " is no longer available for this show"
                );
            }
            if (!showSeat.getSeat().getScreen().getId().equals(show.getScreen().getId())) {
                throw new IllegalArgumentException(
                        "Seat " + showSeat.getSeat().getId() + " does not belong to this show's screen"
                );
            }
        }

        // Mark the locked inventory rows before saving the booking. The row
        // locks remain held until this transaction commits or rolls back.
        locked.forEach(showSeat -> showSeat.setStatus(SeatHoldStatus.BOOKED));
        showSeatRepository.saveAll(locked);

        List<Seat> seats = locked.stream().map(ShowSeat::getSeat).toList();
        BigDecimal total = show.getTicketPrice() == null
                ? BigDecimal.ZERO
                : BigDecimal.valueOf(show.getTicketPrice()).multiply(BigDecimal.valueOf(seats.size()));

        Booking booking = Booking.builder()
                .user(user)
                .show(show)
                .seats(new ArrayList<>(seats))
                .totalPrice(total)
                .status(BookingStatus.CONFIRMED)
                .idempotencyKey(key != null ? key : UUID.randomUUID())
                .build();

        try {
            return BookingResponse.from(bookingRepository.saveAndFlush(booking));
        } catch (DataIntegrityViolationException ex) {
            // Any persistence uniqueness failure aborts this transaction,
            // including the inventory status update above.
            throw new SeatAlreadyBookedException(
                    "These seats were just booked by another request. Please choose different seats."
            );
        }
    }

    private void validateSameScreen(Show show, List<Seat> seats) {
        Long screenId = show.getScreen().getId();
        for (Seat seat : seats) {
            if (seat.getScreen() == null || !screenId.equals(seat.getScreen().getId())) {
                throw new IllegalArgumentException(
                        "Seat " + seat.getId() + " does not belong to this show's screen"
                );
            }
        }
    }

    @Transactional(readOnly = true)
    public BookingResponse getBookingById(Long id) {
        Booking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Booking not found with id: " + id));
        return BookingResponse.from(booking);
    }

    /** Map lazy relationships to DTOs while the read transaction is active. */
    @Transactional(readOnly = true)
    public Page<BookingResponse> getBookingByUser(Long userId, Pageable pageable) {
        return bookingRepository.findByUserId(userId, pageable).map(BookingResponse::from);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getBookingByUser(Long userId) {
        return bookingRepository.findByUserId(userId, Pageable.unpaged())
                .map(BookingResponse::from).getContent();
    }

    @Transactional
    public BookingResponse cancelBooking(Long bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Booking not found with id: " + bookingId));
        if (booking.getStatus() == BookingStatus.CANCELLED) {
            return BookingResponse.from(booking);
        }

        List<Long> seatIds = booking.getSeats().stream().map(Seat::getId).toList();
        if (!seatIds.isEmpty()) {
            List<ShowSeat> rows = showSeatRepository
                    .lockByShowIdAndSeatIds(booking.getShow().getId(), seatIds);
            if (rows.size() != seatIds.size()) {
                throw new ConflictException(
                        "Seat inventory is incomplete; booking cancellation was not applied."
                );
            }
            rows.forEach(row -> row.setStatus(SeatHoldStatus.AVAILABLE));
            showSeatRepository.saveAll(rows);
        }

        booking.setStatus(BookingStatus.CANCELLED);
        return BookingResponse.from(bookingRepository.save(booking));
    }

    @Transactional
    public BookingResponse cancelbooking(Long bookingId) {
        return cancelBooking(bookingId);
    }

    /** Return only seats whose per-show inventory row explicitly says AVAILABLE. */
    @Transactional(readOnly = true)
    public List<Seat> getAvailableSeats(Long showId) {
        Show show = showService.getShowById(showId);
        List<Seat> allSeats = seatRepository.findByScreenId(show.getScreen().getId());
        List<ShowSeat> rows = showSeatRepository.findByShowId(showId);

        Set<Long> expectedSeatIds = new HashSet<>();
        allSeats.forEach(seat -> expectedSeatIds.add(seat.getId()));
        Set<Long> inventorySeatIds = new HashSet<>();
        rows.forEach(row -> inventorySeatIds.add(row.getSeat().getId()));

        if (rows.size() != allSeats.size() || !inventorySeatIds.equals(expectedSeatIds)) {
            throw new ConflictException(
                    "Seat inventory is incomplete for this show. Please contact support."
            );
        }

        return rows.stream()
                .filter(row -> row.getStatus() == SeatHoldStatus.AVAILABLE)
                .map(ShowSeat::getSeat)
                .toList();
    }
}
