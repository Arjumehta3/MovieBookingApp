
package com.cfs.BMS.exception;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.net.URI;
import java.time.Instant;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log =
            LoggerFactory.getLogger(GlobalExceptionHandler.class);

    private ProblemDetail problem(HttpStatus status, String detail) {

        ProblemDetail pd =
                ProblemDetail.forStatusAndDetail(status, detail);

        pd.setType(URI.create(
                "https://bookmyshow.local/problems/" + status.value()
        ));

        pd.setProperty("timestamp", Instant.now().toString());

        return pd;
    }

    // Seat already booked
    @ExceptionHandler(SeatAlreadyBookedException.class)
    public ProblemDetail handleSeatConflict(
            SeatAlreadyBookedException ex) {

        return problem(HttpStatus.CONFLICT, ex.getMessage());
    }

    // General booking conflict
    @ExceptionHandler(ConflictException.class)
    public ProblemDetail handleConflict(ConflictException ex) {

        return problem(HttpStatus.CONFLICT, ex.getMessage());
    }

    // Resource not found
    @ExceptionHandler(NotFoundException.class)
    public ProblemDetail handleNotFound(NotFoundException ex) {

        return problem(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    // Validation errors
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleValidation(
            MethodArgumentNotValidException ex) {

        String msg = ex.getBindingResult()
                .getFieldErrors()
                .stream()
                .map(f -> f.getField() + ": " + f.getDefaultMessage())
                .reduce((a, b) -> a + "; " + b)
                .orElse("Validation failed");

        log.warn("Request validation failed: {}", msg);

        return problem(HttpStatus.BAD_REQUEST, msg);
    }

    // Invalid JSON request body
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ProblemDetail handleUnreadableMessage(
            HttpMessageNotReadableException ex) {

        log.warn("Invalid request body received", ex);

        return problem(
                HttpStatus.BAD_REQUEST,
                "Invalid request body. Check JSON field names and data types."
        );
    }

    // Illegal arguments
    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail handleBadRequest(
            IllegalArgumentException ex) {

        return problem(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    // All other unexpected errors
    @ExceptionHandler(Exception.class)
    public ProblemDetail handleGeneric(Exception ex) {

        // Print complete error and stack trace in IntelliJ console
        log.error("Unhandled exception occurred:", ex);

        return problem(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Something went wrong. Check backend console for details."
        );
    }
}
