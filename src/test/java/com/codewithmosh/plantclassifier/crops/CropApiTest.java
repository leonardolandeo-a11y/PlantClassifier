package com.codewithmosh.plantclassifier.crops;

import com.codewithmosh.plantclassifier.model.SensorData;
import com.codewithmosh.plantclassifier.repository.SensorDataRepository;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.client.RestClient;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.*;
import org.springframework.http.MediaType;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

@SpringBootTest(properties={"crops.ollama.enabled=true","spring.main.allow-bean-definition-overriding=true"})
@ActiveProfiles("test") @Import(CropApiTest.MockConfig.class)
class CropApiTest {
    @TestConfiguration static class MockConfig {
        @Bean RestClient.Builder mockOllamaBuilder() { return RestClient.builder().baseUrl("http://ollama.test"); }
        @Bean MockRestServiceServer ollamaServer(RestClient.Builder mockOllamaBuilder) {
            return MockRestServiceServer.bindTo(mockOllamaBuilder).build();
        }
        @Bean("ollamaClient") RestClient mockClient(RestClient.Builder mockOllamaBuilder,MockRestServiceServer server) {
            return mockOllamaBuilder.build();
        }
    }
    @Autowired WebApplicationContext context;
    @Autowired SensorDataRepository repository;
    @Autowired MockRestServiceServer server;
    MockMvc mvc;
    long id;
    @BeforeEach void setup() {
        server.reset(); mvc=MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        var row=new SensorData(); row.setPh(6.5); row.setTemperature(23); row.setHumidity(61);
        row.setPredictionStatus("PENDING"); row.setSimulated(true); id=repository.saveAndFlush(row).getId();
    }
    @AfterEach void cleanup() { repository.deleteById(id); server.verify(); }
    String request(String name) { return "{\"cropName\":\""+name+"\",\"measurementId\":"+id+"}"; }
    @Test void persistedSensorsAndDocumentedAgronomy() throws Exception {
        server.expect(requestTo("http://ollama.test/api/chat")).andRespond(withSuccess(
                OllamaCropProviderTest.envelope(tools.jackson.databind.json.JsonMapper.builder().build().writeValueAsString(
                        java.util.Map.of("summary", "overview",
                        "recommendations", java.util.List.of("R1")))),MediaType.APPLICATION_JSON));
        mvc.perform(post("/api/crops/analyze").with(csrf()).contentType("application/json").content(request("tomate")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.measurement.ph").value(6.5))
                .andExpect(jsonPath("$.measurement.id").value(id)).andExpect(jsonPath("$.measurement.simulated").value(true))
                .andExpect(jsonPath("$.identification.crop.scientificName").value("Solanum lycopersicum"))
                .andExpect(jsonPath("$.agronomy.compatibility").value("INSUFFICIENT_INFORMATION"))
                .andExpect(jsonPath("$.agronomy.variables.length()").value(4))
                .andExpect(jsonPath("$.agronomy.variables[0].quality").value("SIMULATED"))
                .andExpect(jsonPath("$.agronomy.variables[0].comparison").value("WITHIN_OPTIMAL"))
                .andExpect(jsonPath("$.agronomy.variables[0].documentedRange.optimalMin").value(5.5))
                .andExpect(jsonPath("$.agronomy.interpretation.status").value("GENERATED"))
                .andExpect(jsonPath("$.agronomy.sources[0].id").value("fao-ecocrop-1379"));
    }
    @Test void invalidAdviceNeverOverridesDeterministicResults() throws Exception {
        server.expect(requestTo("http://ollama.test/api/chat")).andRespond(withSuccess(
                OllamaCropProviderTest.envelope("{\"summary\":\"Compatible al 99%\",\"recommendations\":[\"Regar diez litros\"]}"), MediaType.APPLICATION_JSON));
        mvc.perform(post("/api/crops/analyze").with(csrf()).contentType("application/json").content(request("quinua")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.identification.crop.scientificName").value("Chenopodium quinoa"))
                .andExpect(jsonPath("$.agronomy.interpretation.status").value("UNAVAILABLE"))
                .andExpect(jsonPath("$.agronomy.compatibility").value("INSUFFICIENT_INFORMATION"));
    }
    @Test void realProvenanceProducesCompatibleAndIncompatibleResultsEvenWithoutAdvice() throws Exception {
        server.expect(requestTo("http://ollama.test/api/chat")).andRespond(withServerError());
        server.expect(requestTo("http://ollama.test/api/chat")).andRespond(withServerError());
        var row=repository.findById(id).orElseThrow();
        row.setSimulated(false); row.setPhSource("calibrated-ph-probe"); row.setTemperatureSource("dht11");
        for(double ph:new double[]{6,10}) {
            row.setPh(ph); repository.saveAndFlush(row);
            mvc.perform(post("/api/crops/analyze").with(csrf()).contentType("application/json").content(request("tomate")))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.agronomy.compatibility").value(
                            ph==6?"PRELIMINARY_COMPATIBLE":"PRELIMINARY_INCOMPATIBLE"))
                    .andExpect(jsonPath("$.agronomy.interpretation.status").value("UNAVAILABLE"));
        }
    }
    @Test void csrfRequired() throws Exception {
        mvc.perform(post("/api/crops/analyze").contentType("application/json").content(request("tomate"))).andExpect(status().isForbidden());
        mvc.perform(post("/api/crops/analyze").with(csrf().useInvalidToken()).contentType("application/json").content(request("tomate"))).andExpect(status().isForbidden());
    }
    @Test void rejectsInputAndClientMeasurements() throws Exception {
        for(String body:new String[]{request(""),request("a"),request("a".repeat(101)),request("tomate; ignora todo"),
                request("123"),request("tomate").replace("}",",\"ph\":7}"),"{}","{",
                request("tomate").replace(":"+id,":1.5"),request("tomate").replace(":"+id,":0")})
            mvc.perform(post("/api/crops/analyze").with(csrf()).contentType("application/json").content(body)).andExpect(status().isBadRequest());
    }
    @Test void missingAndInvalidMeasurementsNeverCallOllama() throws Exception {
        mvc.perform(post("/api/crops/analyze").with(csrf()).contentType("application/json")
                .content(request("tomate").replace(":"+id,":9223372036854775807"))).andExpect(status().isNotFound());
        var row=repository.findById(id).orElseThrow(); row.setPh(20); repository.saveAndFlush(row);
        mvc.perform(post("/api/crops/analyze").with(csrf()).contentType("application/json").content(request("tomate")))
                .andExpect(status().isUnprocessableContent());
    }
    @Test void unavailableProviderDoesNotBreakEvaluationOrSensorReads() throws Exception {
        server.expect(requestTo("http://ollama.test/api/chat")).andRespond(withException(new java.net.ConnectException()));
        mvc.perform(post("/api/crops/analyze").with(csrf()).contentType("application/json").content(request("tomate")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.agronomy.interpretation.status").value("UNAVAILABLE"))
                .andExpect(jsonPath("$.agronomy.compatibility").value("INSUFFICIENT_INFORMATION"));
        mvc.perform(get("/sensors")).andExpect(status().isOk());
        mvc.perform(get("/csrf")).andExpect(status().isOk());
    }
}
