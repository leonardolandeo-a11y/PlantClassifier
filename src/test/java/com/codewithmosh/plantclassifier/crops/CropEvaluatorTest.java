package com.codewithmosh.plantclassifier.crops;

import org.junit.jupiter.api.Test;
import java.time.Instant;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static com.codewithmosh.plantclassifier.crops.CropContracts.*;

class CropEvaluatorTest {
    final CropCatalog catalog=new CropCatalog();
    final CropEvaluator evaluator=new CropEvaluator();
    CropEvaluatorTest() throws Exception {}
    static Measurement real(double ph,double temperature) {
        return new Measurement(1,ph,temperature,60,45.0,Instant.now(),false,"calibrated-ph-probe","dht11","dht11","resistive-analog","calibrated");
    }
    @Test void compatibleOnlyForDocumentedSubsetWithoutInventedHumidityLimits() {
        var result=evaluator.evaluate(real(6,25),catalog.find("tomate"));
        assertEquals(Compatibility.PRELIMINARY_COMPATIBLE,result.compatibility());
        assertEquals(4,result.variables().size());
        assertNull(result.variables().get(2).documentedRange());
        assertNull(result.variables().get(3).documentedRange());
        assertEquals("NO_COMPARABLE_REFERENCE",result.variables().get(3).state());
        assertFalse(result.limitations().isEmpty());
    }
    @Test void incompatibleOutsideAbsoluteAndMarginalOutsideOptimal() {
        assertEquals(Compatibility.PRELIMINARY_INCOMPATIBLE,evaluator.evaluate(real(8,25),catalog.find("tomate")).compatibility());
        assertEquals(Compatibility.PRELIMINARY_INCOMPATIBLE,evaluator.evaluate(real(6,36),catalog.find("tomate")).compatibility());
        assertEquals(Compatibility.MARGINAL,evaluator.evaluate(real(7,25),catalog.find("tomate")).compatibility());
    }
    @Test void referenceBoundariesAreInclusive() {
        for(var values:List.of(new double[]{5.5,20},new double[]{6.8,27}))
            assertEquals(Compatibility.PRELIMINARY_COMPATIBLE,evaluator.evaluate(real(values[0],values[1]),catalog.find("tomate")).compatibility());
        for(var values:List.of(new double[]{5,7},new double[]{7.5,35}))
            assertEquals(Compatibility.MARGINAL,evaluator.evaluate(real(values[0],values[1]),catalog.find("tomate")).compatibility());
    }
    @Test void unknownCropHasFourExplicitUnreferencedVariables() {
        var result=evaluator.evaluate(real(6,25),catalog.find("xyzabcqwerty"));
        assertEquals(Compatibility.INSUFFICIENT_INFORMATION,result.compatibility());
        assertTrue(result.sources().isEmpty());
        assertTrue(result.variables().stream().allMatch(v->v.documentedRange()==null));
    }
    @Test void cropOutsideRandomForestAndAliasesResolveSameRecord() {
        var crop=catalog.find("QUÍNOA");
        assertEquals(crop,catalog.find("Chenopodium quinoa"));
        assertEquals(Compatibility.PRELIMINARY_COMPATIBLE,evaluator.evaluate(real(7,16),crop).compatibility());
        assertEquals(catalog.find("tomate"),catalog.find("Lycopersicon esculentum"));
    }
    @Test void simulatedDataCannotEstablishRealCompatibility() {
        var m=new Measurement(1,12,60,50,30.0,Instant.now(),true,"software","software","software","software","calibrated");
        var result=evaluator.evaluate(m,catalog.find("tomate"));
        assertEquals(Compatibility.INSUFFICIENT_INFORMATION,result.compatibility());
        assertTrue(result.variables().stream().allMatch(v->v.quality()==Quality.SIMULATED));
        assertEquals(Comparison.OUTSIDE_ABSOLUTE,result.variables().getFirst().comparison());
        assertEquals(Comparison.OUTSIDE_ABSOLUTE,result.variables().get(1).comparison());
        assertEquals(Comparison.NOT_COMPARABLE,result.variables().get(2).comparison());
    }
    @Test void aggregateSimulationFlagDoesNotHideRealChannelsInMixedCapture() {
        var m=new Measurement(1,6,25,50,45.0,null,true,"potentiometer","dht11","dht11","resistive-analog","uncalibrated");
        var result=evaluator.evaluate(m,catalog.find("tomate"));
        assertEquals(Quality.UNCALIBRATED,result.variables().get(0).quality());
        assertEquals(Quality.REAL,result.variables().get(1).quality());
        assertEquals(Quality.REAL,result.variables().get(2).quality());
        assertEquals(Quality.UNCALIBRATED,result.variables().get(3).quality());
        assertEquals(Compatibility.INSUFFICIENT_INFORMATION,result.compatibility());
    }
    @Test void uncalibratedUnknownAndMissingRemainDistinct() {
        var m=new Measurement(1,6,25,50,null,null,null,"potentiometer",null,null,null,null);
        var result=evaluator.evaluate(m,catalog.find("tomate"));
        assertEquals(Quality.UNCALIBRATED,result.variables().get(0).quality());
        assertEquals(Quality.UNKNOWN,result.variables().get(1).quality());
        assertEquals(Quality.MISSING,result.variables().get(3).quality());
        assertEquals(Compatibility.INSUFFICIENT_INFORMATION,result.compatibility());
    }
    @Test void oneReliableContradictionSurvivesOtherMissingEvidence() {
        var m=new Measurement(1,10,25,50,null,null,false,"calibrated-ph-probe",null,null,null,null);
        assertEquals(Compatibility.PRELIMINARY_INCOMPATIBLE,evaluator.evaluate(m,catalog.find("tomate")).compatibility());
    }
    @Test void rejectsInvalidCatalogReferences() {
        var e=catalog.find("tomate").orElseThrow();
        for(var r:List.of(new Reference(5,4,0,10,"pH","scope","fao-ecocrop-1379"),
                new Reference(5,6,0,10,"pH","scope","invented"),new Reference(5,6,0,Double.NaN,"pH","scope","fao-ecocrop-1379"))) {
            assertThrows(IllegalStateException.class,()->CropCatalog.validate(new CropCatalog.Entry(e.commonName(),e.scientificName(),e.aliases(),e.description(),Map.of("ph",r),e.sources())));
        }
    }
    @Test void simulatedAndUncalibratedValuesKeepNumericalBoundariesWithoutRealAptitude() {
        for(var ph: new double[]{5.5,6.8,7,8}) {
            var m=new Measurement(1,ph,25,50,null,null,true,"potentiometer","software","software",null,null);
            var a=evaluator.evaluate(m,catalog.find("tomate"));
            assertEquals(Compatibility.INSUFFICIENT_INFORMATION,a.compatibility());
            assertEquals(Quality.UNCALIBRATED,a.variables().getFirst().quality());
            assertEquals(ph<=6.8?Comparison.WITHIN_OPTIMAL:ph<=7.5?Comparison.OUTSIDE_OPTIMAL:Comparison.OUTSIDE_ABSOLUTE,a.variables().getFirst().comparison());
            assertEquals(Comparison.WITHIN_OPTIMAL,a.variables().get(1).comparison());
            assertTrue(CropAdvice.allowed(a).getFirst().contains("fao-ecocrop-1379"));
            assertTrue(CropAdvice.allowed(a).getFirst().contains("medición real y calibrada"));
        }
    }
}
