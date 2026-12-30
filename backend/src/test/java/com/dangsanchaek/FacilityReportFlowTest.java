package com.dangsanchaek;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 폐업한 시설을 신고하면 관리자가 확인해 숨기는 흐름. 시설 데이터를 다른 테스트와 함께 쓰므로 마지막에 다시 보이게 되돌린다 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class FacilityReportFlowTest extends PostLaunchTestSupport {

    private static final String NEAR = "/facilities?swLat=37.49&swLng=126.99&neLat=37.51&neLng=127.01";

    @Test
    void 폐업_신고를_받아_숨기면_지도_검색_즐겨찾기에서_빠지고_다시_보일_수_있다() throws Exception {
        Member member = signup();
        Member admin = signupAdmin();
        String list = mvc.perform(get(NEAR + "&categories=CAFE")).andReturn().getResponse().getContentAsString();
        int id = JsonPath.read(list, "$.facilities[0].id");
        call(put("/users/me/favorite-facilities/" + id), member, null).andExpect(status().isNoContent());

        call(post("/reports"), null, report(id, "CLOSED")).andExpect(status().isUnauthorized());
        call(post("/reports"), member, report(999999, "CLOSED")).andExpect(status().isNotFound());
        // 시설에는 시설용 사유만, 사용자에게는 시설용 사유를 쓸 수 없다
        call(post("/reports"), member, report(id, "SPAM")).andExpect(status().isBadRequest());
        call(post("/reports"), member, "{\"targetType\":\"USER\",\"targetId\":" + admin.id() + ",\"reason\":\"CLOSED\"}")
                .andExpect(status().isBadRequest());
        int reportId = id(call(post("/reports"), member, report(id, "CLOSED")).andExpect(status().isCreated()));
        call(post("/reports"), member, report(id, "ETC")).andExpect(status().isConflict());

        call(patch("/admin/reports/" + reportId), admin, "{\"action\":\"SUSPEND\"}").andExpect(status().isBadRequest());
        call(patch("/admin/reports/" + reportId), admin, "{\"action\":\"HIDE\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTION_TAKEN"))
                .andExpect(jsonPath("$.target.preview", startsWith("댕댕카페")))
                .andExpect(jsonPath("$.target.hidden").value(true));

        mvc.perform(get(NEAR)).andExpect(jsonPath("$.facilities[*].id", not(hasItem(id))));
        mvc.perform(get("/facilities/search?q=댕댕카페&lat=37.5&lng=127.0")).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/facilities/" + id)).andExpect(status().isNotFound());
        fetch("/users/me/favorite-facilities", member).andExpect(jsonPath("$", hasSize(0)));

        String visible = "/admin/facilities/" + id + "/visibility";
        call(patch(visible), member, "{\"hidden\":false}").andExpect(status().isForbidden());
        call(patch(visible), admin, "{\"hidden\":false}").andExpect(status().isNoContent());
        mvc.perform(get("/facilities/" + id)).andExpect(status().isOk());
        fetch("/users/me/favorite-facilities", member).andExpect(jsonPath("$", hasSize(1)));
    }

    private static String report(int facilityId, String reason) {
        return "{\"targetType\":\"FACILITY\",\"targetId\":%d,\"reason\":\"%s\"}".formatted(facilityId, reason);
    }
}
