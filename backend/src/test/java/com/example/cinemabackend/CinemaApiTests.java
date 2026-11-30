package com.example.cinemabackend;

import java.util.UUID;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CinemaApiTests {
    @Autowired MockMvc mvc;

    @Test void uploadedPosterIsPublicAndRemovedWithMovie() throws Exception {
        String image = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
        String body = """
            {"title":"Poster upload","poster":"","posterImage":"data:image/png;base64,%s",
             "status":"nowPlaying","genres":[],"duration":90,"rating":"P","synopsis":"Test"}
            """.formatted(image);
        String location = mvc.perform(post("/api/admin/movies").with(user("admin").roles("ADMIN"))
                .with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        var movie = new tools.jackson.databind.ObjectMapper().readTree(location);
        String poster = "/api/movies/" + movie.get("id").asString() + "/poster";
        org.junit.jupiter.api.Assertions.assertEquals(poster, movie.get("poster").asString());
        mvc.perform(get(poster)).andExpect(status().isOk()).andExpect(content().contentType("image/png"))
            .andExpect(content().bytes(Base64.getDecoder().decode(image)));
        mvc.perform(delete("/api/admin/movies/" + movie.get("id").asString()).with(user("admin").roles("ADMIN")).with(csrf()))
            .andExpect(status().isNoContent());
        mvc.perform(get(poster)).andExpect(status().isNotFound());
    }

    @Test void registrationNormalizesEmailAndPreventsDuplicates() throws Exception {
        String email = UUID.randomUUID() + "@example.com";
        String body = "{\"name\":\"Khach hang\",\"email\":\"" + email.toUpperCase() + "\",\"password\":\"Customer123!\"}";
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.email").value(email))
            .andExpect(jsonPath("$.role").value("CUSTOMER")).andExpect(jsonPath("$.password").doesNotExist());
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isConflict());
    }

    @Test void csrfAndAdminAuthorizationAreEnforced() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"admin@test.local\",\"password\":\"AdminTest123!\"}"))
            .andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/catalog")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/catalog").with(user("customer").roles("CUSTOMER")))
            .andExpect(status().isForbidden());
        mvc.perform(get("/api/health")).andExpect(status().isOk());
    }
}

