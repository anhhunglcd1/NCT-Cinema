package com.example.cinemabackend;

import java.util.UUID;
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

