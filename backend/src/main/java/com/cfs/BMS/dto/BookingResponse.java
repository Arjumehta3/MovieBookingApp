package com.cfs.BMS.dto;

import com.cfs.BMS.entity.Booking;
import com.cfs.BMS.entity.City;
import com.cfs.BMS.entity.Movie;
import com.cfs.BMS.entity.Screen;
import com.cfs.BMS.entity.Seat;
import com.cfs.BMS.entity.Show;
import com.cfs.BMS.entity.Theater;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

/**
 * JSON-safe booking response. Maps JPA entities while the service transaction
 * is still open, so Jackson never has to serialize lazy Hibernate proxies.
 */
public record BookingResponse(
        Long id,
        String status,
        BigDecimal totalPrice,
        LocalDateTime bookedAt,
        ShowInfo show,
        List<SeatInfo> seats
) {
    public static BookingResponse from(Booking booking) {
        Show showEntity = booking.getShow();
        ShowInfo showInfo = null;

        if (showEntity != null) {
            Movie movie = showEntity.getMovie();
            Screen screen = showEntity.getScreen();

            MovieInfo movieInfo = movie == null ? null : new MovieInfo(
                    movie.getId(), movie.getTitle(), movie.getDescription(), movie.getGenre(),
                    movie.getLanguage(), movie.getDurationMinutes(), movie.getRating(),
                    movie.getReleaseDate(), movie.getPosterUrl());

            ScreenInfo screenInfo = null;
            if (screen != null) {
                Theater theater = screen.getTheater();
                TheaterInfo theaterInfo = null;
                if (theater != null) {
                    City city = theater.getCity();
                    CityInfo cityInfo = city == null ? null
                            : new CityInfo(city.getId(), city.getName(), city.getState());
                    theaterInfo = new TheaterInfo(theater.getId(), theater.getName(),
                            theater.getAddress(), cityInfo);
                }
                screenInfo = new ScreenInfo(screen.getId(), screen.getName(),
                        screen.getTotalSeats(), theaterInfo);
            }

            showInfo = new ShowInfo(showEntity.getId(), movieInfo, screenInfo,
                    showEntity.getShowDate(), showEntity.getStartTime(),
                    showEntity.getEndTime(), showEntity.getTicketPrice());
        }

        List<SeatInfo> seatInfo = booking.getSeats() == null ? List.of()
                : booking.getSeats().stream().map(BookingResponse::toSeatInfo).toList();

        return new BookingResponse(
                booking.getId(),
                booking.getStatus() == null ? null : booking.getStatus().name(),
                booking.getTotalPrice(),
                booking.getBookedAt(),
                showInfo,
                seatInfo
        );
    }

    private static SeatInfo toSeatInfo(Seat seat) {
        return new SeatInfo(seat.getId(), seat.getSeatNumber(), seat.getRow(),
                seat.getCol(), seat.getSeatType() == null ? null : seat.getSeatType().name());
    }

    public record MovieInfo(Long id, String title, String description, String genre,
                            String language, Integer durationMinutes, Double rating,
                            LocalDate releaseDate, String posterUrl) {}

    public record CityInfo(Long id, String name, String state) {}

    public record TheaterInfo(Long id, String name, String address, CityInfo city) {}

    public record ScreenInfo(Long id, String name, Integer totalSeats, TheaterInfo theater) {}

    public record ShowInfo(Long id, MovieInfo movie, ScreenInfo screen, LocalDate showDate,
                           LocalTime startTime, LocalTime endTime, Double ticketPrice) {}

    public record SeatInfo(Long id, String seatNumber, String row, Integer col, String seatType) {}
}
