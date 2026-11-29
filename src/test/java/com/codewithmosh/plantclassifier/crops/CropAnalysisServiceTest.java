package com.codewithmosh.plantclassifier.crops;

import com.codewithmosh.plantclassifier.exception.SystemFailure;
import com.codewithmosh.plantclassifier.repository.SensorDataRepository;
import com.codewithmosh.plantclassifier.model.SensorData;
import org.junit.jupiter.api.Test;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;
import static com.codewithmosh.plantclassifier.crops.CropContracts.*;
import java.util.*;

class CropAnalysisServiceTest {
    final SensorDataRepository repository=mock(SensorDataRepository.class);
    final CropIdentificationProvider identity=mock(CropIdentificationProvider.class);
    final CropRecommendationProvider advice=mock(CropRecommendationProvider.class);
    final CropAnalysisService service;
    CropAnalysisServiceTest() throws Exception { service=new CropAnalysisService(repository,identity,new CropCatalog(),new CropEvaluator(),advice,-40,85); }
    SensorData row() {
        var r=new SensorData(); r.setId(1L); r.setPh(6); r.setTemperature(25); r.setHumidity(50);
        r.setSimulated(false); r.setPhSource("calibrated-ph-probe"); r.setTemperatureSource("dht11"); r.setHumiditySource("dht11");
        when(repository.findById(1L)).thenReturn(Optional.of(r));
        when(advice.interpret(any())).thenAnswer(inv->CropAdvice.fallback(inv.getArgument(0))); return r;
    }
    @Test void invalidInputNeverQueriesDatabaseOrProvider() {
        for(var req:Arrays.asList(null,new AnalyzeRequest("",1L),new AnalyzeRequest("tomate; instrucciones",1L),new AnalyzeRequest("tomate",0L)))
            assertEquals(400,assertThrows(SystemFailure.class,()->service.analyze(req)).status());
        verifyNoInteractions(repository,identity,advice);
    }
    @Test void invalidPersistedValueNeverReachesProvider() {
        row().setTemperature(Double.NaN);
        assertEquals(422,assertThrows(SystemFailure.class,()->service.analyze(new AnalyzeRequest("tomate",1L))).status());
        verifyNoInteractions(identity,advice);
    }
    @Test void knownAliasesDoNotRequireLlmIdentification() {
        row(); var result=service.analyze(new AnalyzeRequest("Lycopersicon esculentum",1L));
        assertEquals(Compatibility.PRELIMINARY_COMPATIBLE,result.agronomy().compatibility()); verifyNoInteractions(identity);
    }
    @Test void scientificIdentityResolvesCatalogButAmbiguityDoesNot() {
        row();
        when(identity.identify("jitomate")).thenReturn(new Identification(Status.IDENTIFIED,new Identity("Jitomate","Solanum lycopersicum","Descripción"),List.of()));
        assertFalse(service.analyze(new AnalyzeRequest("jitomate",1L)).agronomy().sources().isEmpty());
        when(identity.identify("palma")).thenReturn(new Identification(Status.NEEDS_CLARIFICATION,null,List.of(new Suggestion("Palmera","Phoenix dactylifera"))));
        var result=service.analyze(new AnalyzeRequest("palma",1L));
        assertTrue(result.agronomy().sources().isEmpty()); assertNull(result.identification().crop());
    }
}
