package com.dangsanchaek;

import com.dangsanchaek.support.TestImages;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;

import java.util.UUID;

import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DogProfilePhotoFlowTest {

    private static final byte[] FIRST_IMAGE = TestImages.plain("jpg", 0xAA0000);
    private static final byte[] SECOND_IMAGE = TestImages.plain("jpg", 0x00AA00);

    @Autowired
    MockMvc mvc;

    @Test
    void ownerCanCreateReplaceAndDeletePhoto() throws Exception {
        String owner = signup();
        String other = signup();
        String created = createWithPhoto(owner);
        int dogId = JsonPath.read(created, "$.id");
        String oldUrl = JsonPath.read(created, "$.profileImageUrl");

        mvc.perform(get(oldUrl)).andExpect(status().isOk()).andExpect(content().bytes(FIRST_IMAGE));
        call(get("/dogs"), owner).andExpect(jsonPath("$[0].profileImageUrl").value(startsWith(pathOf(oldUrl))));

        call(patch("/dogs/{dogId}", dogId).contentType(MediaType.APPLICATION_JSON).content("""
                {"name":"보리"}
                """), owner)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profileImageUrl").value(startsWith(pathOf(oldUrl))));

        call(multipart(HttpMethod.PATCH, "/dogs/{dogId}", dogId)
                .file(photo("image/jpeg", SECOND_IMAGE)), other).andExpect(status().isNotFound());
        call(multipart(HttpMethod.PATCH, "/dogs/{dogId}", dogId)
                .file(photo("application/pdf", SECOND_IMAGE)).param("name", "바뀌면 안 되는 이름"), owner)
                .andExpect(status().isBadRequest());
        call(get("/dogs/{dogId}", dogId), owner)
                .andExpect(jsonPath("$.name").value("보리"))
                .andExpect(jsonPath("$.profileImageUrl").value(startsWith(pathOf(oldUrl))));

        String replaced = call(multipart(HttpMethod.PATCH, "/dogs/{dogId}", dogId)
                .file(photo("image/jpeg", SECOND_IMAGE)), owner)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("보리"))
                .andReturn().getResponse().getContentAsString();
        String newUrl = JsonPath.read(replaced, "$.profileImageUrl");
        mvc.perform(get(newUrl)).andExpect(status().isOk()).andExpect(content().bytes(SECOND_IMAGE));
        mvc.perform(get(oldUrl)).andExpect(status().isNotFound());

        call(delete("/dogs/{dogId}", dogId), owner).andExpect(status().isNoContent());
        mvc.perform(get(newUrl)).andExpect(status().isNotFound());
    }

    @Test
    void ownerCanRestoreDefaultPhotoAndUploadAgain() throws Exception {
        String owner = signup();
        String other = signup();
        String created = createWithPhoto(owner);
        int dogId = JsonPath.read(created, "$.id");
        String oldUrl = JsonPath.read(created, "$.profileImageUrl");
        String reset = "{\"profileImageUrl\":\"\"}";

        call(patch("/dogs/{dogId}", dogId).contentType(MediaType.APPLICATION_JSON).content(reset), other)
                .andExpect(status().isNotFound());
        mvc.perform(get(oldUrl)).andExpect(status().isOk());

        call(patch("/dogs/{dogId}", dogId).contentType(MediaType.APPLICATION_JSON).content(reset), owner)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profileImageUrl").doesNotExist())
                .andExpect(jsonPath("$.name").value(JsonPath.<String>read(created, "$.name")))
                .andExpect(jsonPath("$.birthDate").value("2020-01-01"));
        call(get("/dogs/{dogId}", dogId), owner)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profileImageUrl").doesNotExist());
        mvc.perform(get(oldUrl)).andExpect(status().isNotFound());

        String uploaded = call(multipart(HttpMethod.PATCH, "/dogs/{dogId}", dogId)
                .file(photo("image/jpeg", SECOND_IMAGE)), owner)
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        mvc.perform(get(JsonPath.<String>read(uploaded, "$.profileImageUrl")))
                .andExpect(status().isOk()).andExpect(content().bytes(SECOND_IMAGE));
    }

    @Test
    void withdrawalRemovesDogPhoto() throws Exception {
        String owner = signup();
        String url = JsonPath.read(createWithPhoto(owner), "$.profileImageUrl");

        call(delete("/users/me"), owner).andExpect(status().isNoContent());
        mvc.perform(get(url)).andExpect(status().isNotFound());
    }

    private String createWithPhoto(String owner) throws Exception {
        return call(multipart("/dogs").file(photo("image/jpeg", FIRST_IMAGE))
                .param("name", "콩이")
                .param("birthDate", "2020-01-01")
                .param("neutered", "false"), owner)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.birthDate").value("2020-01-01"))
                .andExpect(jsonPath("$.neutered").value(false))
                .andExpect(jsonPath("$.profileImageUrl").value(startsWith("/files/dog-profiles/")))
                .andReturn().getResponse().getContentAsString();
    }

    private ResultActions call(AbstractMockHttpServletRequestBuilder<?> req, String token) throws Exception {
        return mvc.perform(req.header(HttpHeaders.AUTHORIZATION, "Bearer " + token));
    }

    private static MockMultipartFile photo(String contentType, byte[] bytes) {
        return new MockMultipartFile("image", "dog.jpg", contentType, bytes);
    }

    private static String pathOf(String url) {
        return url.substring(0, url.indexOf('?') + 1);
    }

    private String signup() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String response = mvc.perform(post("/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"dog%s@test.dev","password":"walk1234","nickname":"dog%s"}
                """.formatted(suffix, suffix)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.accessToken");
    }
}
