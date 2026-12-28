package com.cfs.BMS.service;


import com.cfs.BMS.dto.ShowRequest;
import com.cfs.BMS.entity.Movie;
import com.cfs.BMS.entity.Screen;
import com.cfs.BMS.entity.Show;
import com.cfs.BMS.entity.Seat;
import com.cfs.BMS.entity.ShowSeat;
import com.cfs.BMS.enums.SeatHoldStatus;
import com.cfs.BMS.exception.NotFoundException;
import com.cfs.BMS.repository.ShowRepository;
import com.cfs.BMS.repository.SeatRepository;
import com.cfs.BMS.repository.ShowSeatRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ShowService {

    private final ShowRepository showRepository;
    private final SeatRepository seatRepository;
    private final ShowSeatRepository showSeatRepository;
    private final MovieService movieService;
    private final ScreenService screenService;

    //addshow
    @Transactional
    public Show addShow(ShowRequest request)
    {
        Movie movie =movieService.getMovieById(request.getMovieId());
        Screen screen=screenService.getScreenById(request.getScreenId());
        Show show=Show.builder()
                .movie(movie)
                .screen(screen)
                .showDate(request.getShowDate())
                .startTime(request.getStartTime())
                .endTime(request.getEndTime())
                .ticketPrice(request.getTicketPrice())
                .build();

        Show savedShow = showRepository.save(show);
        List<Seat> physicalSeats = seatRepository.findByScreenId(screen.getId());
        if (physicalSeats.isEmpty()) {
            throw new IllegalStateException("This screen has no physical seats. Generate its seat layout before adding a show.");
        }
        List<ShowSeat> inventory = physicalSeats.stream()
                .map(seat -> ShowSeat.builder()
                        .show(savedShow)
                        .seat(seat)
                        .status(SeatHoldStatus.AVAILABLE)
                        .build())
                .toList();
        showSeatRepository.saveAll(inventory);
        return savedShow;
    }

    public List<Show> getAllShow()
    {
        return showRepository.findAll();
    }
    public Show getShowById(Long id)
    {
        return showRepository.findById(id)
                .orElseThrow(()->new NotFoundException("Show not found with id: "+id));

    }

    public List<Show> getShowByMovie(Long movieId)
    {
        return showRepository.findByMovieId(movieId);
    }

    public List<Show> getShowByMovieAndDate(Long movieId, LocalDate date)
    {
        return showRepository.findByMovieIdAndShowDate(movieId,date);
    }

    //getShowByScreen

}
