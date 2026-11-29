package com.codewithmosh.plantclassifier.crops;

import com.codewithmosh.plantclassifier.exception.SystemFailure;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;
import java.net.SocketTimeoutException;
import java.util.concurrent.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class OllamaCropProviderTest {
    static final String IDENTIFIED="""
            {"status":"IDENTIFIED","crop":{"commonName":"Tomate","scientificName":"Solanum lycopersicum",
            "description":"Planta herbácea cultivada por sus frutos carnosos."},"suggestions":[]}
            """;
    final RestClient.Builder builder=RestClient.builder().baseUrl("http://ollama.test");
    final MockRestServiceServer server=MockRestServiceServer.bindTo(builder).build();
    final OllamaCropProvider provider=new OllamaCropProvider(builder.build(),true,"test-model",1);
    static String envelope(String content) {
        return JsonMapper.builder().build().writeValueAsString(java.util.Map.of("done",true,"done_reason","stop",
                "message",java.util.Map.of("role","assistant","content",content)));
    }
    @Test void strictRequestAndSuccessfulResponse() {
        server.expect(requestTo("http://ollama.test/api/chat"))
                .andExpect(jsonPath("$.stream").value(false)).andExpect(jsonPath("$.think").value(false))
                .andExpect(jsonPath("$.options.temperature").value(0)).andExpect(jsonPath("$.options.num_ctx").value(4096))
                .andExpect(jsonPath("$.format.additionalProperties").value(false))
                .andExpect(jsonPath("$.messages[1].content").value("{\"cropName\":\"tomate\"}"))
                .andRespond(withSuccess(envelope(IDENTIFIED),MediaType.APPLICATION_JSON));
        assertEquals(CropContracts.Status.IDENTIFIED,provider.identify("tomate").status()); server.verify();
    }
    @Test void rejectsInvalidJsonShapesTypesAndSemantics() {
        for(String bad:new String[]{"{}","null","[]",IDENTIFIED+" {}",IDENTIFIED.replace("\"IDENTIFIED\"","\"UNKNOWN\""),
                IDENTIFIED.replace("\"suggestions\":[]","\"suggestions\":[],\"extra\":1"),
                IDENTIFIED.replace("\"Tomate\"","123"),IDENTIFIED.replace("\"Tomate\"","\"\""),
                IDENTIFIED.replace("\"status\":","\"status\":\"UNKNOWN\",\"status\":"),
                "{\"status\":\"NEEDS_CLARIFICATION\",\"crop\":null,\"suggestions\":[]}"}) {
            server.reset(); server.expect(requestTo("http://ollama.test/api/chat"))
                    .andRespond(withSuccess(envelope(bad),MediaType.APPLICATION_JSON));
            assertEquals("crop-response",assertThrows(SystemFailure.class,()->provider.identify("tomate")).category());
        }
    }
    @Test void acceptsSuggestionsAndUnknown() {
        for(String value:new String[]{"{\"status\":\"UNKNOWN\",\"crop\":null,\"suggestions\":[]}",
                "{\"status\":\"NEEDS_CLARIFICATION\",\"crop\":null,\"suggestions\":[{\"commonName\":\"Tomate\",\"scientificName\":\"Solanum lycopersicum\"}]}"}) {
            server.reset(); server.expect(requestTo("http://ollama.test/api/chat"))
                    .andRespond(withSuccess(envelope(value),MediaType.APPLICATION_JSON));
            assertNull(provider.identify("tomatte").crop());
        }
    }
    @Test void timeoutDisconnectAndHttpFailureReleasePermit() {
        server.expect(requestTo("http://ollama.test/api/chat")).andRespond(withException(new SocketTimeoutException()));
        server.expect(requestTo("http://ollama.test/api/chat")).andRespond(withException(new java.net.ConnectException()));
        server.expect(requestTo("http://ollama.test/api/chat")).andRespond(withServerError());
        server.expect(requestTo("http://ollama.test/api/chat")).andRespond(withSuccess(envelope(IDENTIFIED),MediaType.APPLICATION_JSON));
        assertEquals(504,assertThrows(SystemFailure.class,()->provider.identify("tomate")).status());
        assertEquals(503,assertThrows(SystemFailure.class,()->provider.identify("tomate")).status());
        assertEquals(503,assertThrows(SystemFailure.class,()->provider.identify("tomate")).status());
        assertNotNull(provider.identify("tomate").crop());
    }
    @Test void disabledDoesNotCallNetwork() {
        var disabled=new OllamaCropProvider(builder.build(),false,"test",1);
        assertEquals("crop-disabled",assertThrows(SystemFailure.class,()->disabled.identify("tomate")).category()); server.verify();
    }
    @Test void concurrencyIsBoundedWithoutQueue() throws Exception {
        var entered=new CountDownLatch(1); var release=new CountDownLatch(1);
        server.expect(requestTo("http://ollama.test/api/chat")).andRespond(request->{
            entered.countDown();
            try { if(!release.await(5,TimeUnit.SECONDS)) throw new AssertionError("Timed out"); }
            catch(InterruptedException ex) { throw new AssertionError(ex); }
            return withSuccess(envelope(IDENTIFIED),MediaType.APPLICATION_JSON).createResponse(request);
        });
        try(var executor=Executors.newVirtualThreadPerTaskExecutor()) {
            var first=executor.submit(()->provider.identify("tomate"));
            try {
                assertTrue(entered.await(5,TimeUnit.SECONDS));
                assertEquals("crop-busy",assertThrows(SystemFailure.class,()->provider.identify("tomate")).category());
            } finally { release.countDown(); }
            assertNotNull(first.get(5,TimeUnit.SECONDS));
        }
    }
    @Test void rejectsTruncatedAndOversizedEnvelopes() {
        for(String value:new String[]{"{",envelope(IDENTIFIED).replace("\"stop\"","\"length\"")," ".repeat(32769)}) {
            server.reset(); server.expect(requestTo("http://ollama.test/api/chat"))
                    .andRespond(withSuccess(value,MediaType.APPLICATION_JSON));
            assertEquals(502,assertThrows(SystemFailure.class,()->provider.identify("tomate")).status());
        }
    }
    @Test void recommendationsAreBoundToTheDeterministicResult() throws Exception {
        var evaluation=new CropEvaluator().evaluate(CropEvaluatorTest.real(6,25),new CropCatalog().find("tomate"));
        var mapper=JsonMapper.builder().build();
        for(String bad:new String[]{
                mapper.writeValueAsString(java.util.Map.of("summary","Compatible al 99%","recommendations",java.util.List.of("R1"))),
                mapper.writeValueAsString(java.util.Map.of("summary","overview","recommendations",java.util.List.of("Regar diez litros"))),
                mapper.writeValueAsString(java.util.Map.of("summary","overview","recommendations",java.util.List.of())),
                mapper.writeValueAsString(java.util.Map.of("summary","overview","recommendations",java.util.List.of("R1","R1")))}) {
            server.reset(); server.expect(requestTo("http://ollama.test/api/chat"))
                    .andRespond(withSuccess(envelope(bad),MediaType.APPLICATION_JSON));
            assertEquals(502,assertThrows(SystemFailure.class,()->provider.interpret(evaluation)).status());
        }
        server.reset(); server.expect(requestTo("http://ollama.test/api/chat"))
                .andExpect(jsonPath("$.format.properties.summary.enum[0]").value("ph"))
                .andRespond(withSuccess(envelope(mapper.writeValueAsString(java.util.Map.of("summary","overview",
                        "recommendations",java.util.List.of("R1")))),MediaType.APPLICATION_JSON));
        var interpreted = provider.interpret(evaluation);
        assertEquals("GENERATED", interpreted.status());
        assertEquals(CropAdvice.summary(evaluation), interpreted.summary());
        assertEquals(java.util.List.of(CropAdvice.allowed(evaluation).getFirst()), interpreted.recommendations());
    }
    @Test void acceptsScientificSubspeciesWithoutInventingSpeciesLevelReferences() {
        server.expect(requestTo("http://ollama.test/api/chat")).andRespond(withSuccess(
                envelope(IDENTIFIED.replace("Solanum lycopersicum","Daucus carota subsp. sativus")),MediaType.APPLICATION_JSON));
        assertEquals("Daucus carota subsp. sativus",provider.identify("zanahoria").crop().scientificName());
    }
}
