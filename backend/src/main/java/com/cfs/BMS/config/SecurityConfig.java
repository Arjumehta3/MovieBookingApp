
package com.cfs.BMS.config;

import com.cfs.BMS.security.JwtAuthFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import jakarta.servlet.http.HttpServletResponse;

@Configuration
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {

        http
                .csrf(AbstractHttpConfigurer::disable)

                .sessionManagement(s ->
                        s.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, exception) -> {
                            response.sendError(
                                    HttpServletResponse.SC_UNAUTHORIZED,
                                    "Login required or token expired"
                            );
                        })
                )

                .authorizeHttpRequests(auth -> auth

                        // Public GET APIs
                        .requestMatchers(HttpMethod.GET,
                                "/api/movies", "/api/movies/**",
                                "/api/v1/movies", "/api/v1/movies/**",

                                "/api/cities", "/api/cities/**",
                                "/api/theaters", "/api/theaters/**",
                                "/api/shows", "/api/shows/**",
                                "/api/screens", "/api/screens/**",
                                "/api/seats", "/api/seats/**"
                        ).permitAll()

                        // Public Authentication APIs
                        .requestMatchers(
                                "/api/users/register",
                                "/api/users/login",
                                "/api/v1/users/register",
                                "/api/v1/users/login"
                        ).permitAll()

                        // Swagger Documentation APIs
                        .requestMatchers(
                                "/v3/api-docs",
                                "/v3/api-docs/**",
                                "/swagger-ui.html",
                                "/swagger-ui/**"
                        ).permitAll()

                        // Public Actuator APIs
                        .requestMatchers(
                                "/actuator/health",
                                "/actuator/info"
                        ).permitAll()

                        // Booking creation requires authentication
                        .requestMatchers(HttpMethod.POST,
                                "/api/bookings",
                                "/api/bookings/**",
                                "/api/v1/bookings",
                                "/api/v1/bookings/**"
                        ).authenticated()

                        // Booking updates require authentication
                        .requestMatchers(HttpMethod.PUT,
                                "/api/bookings",
                                "/api/bookings/**",
                                "/api/v1/bookings",
                                "/api/v1/bookings/**"
                        ).authenticated()

                        .anyRequest().permitAll()
                )

                .addFilterBefore(
                        jwtAuthFilter,
                        UsernamePasswordAuthenticationFilter.class
                );

        return http.build();
    }
}
