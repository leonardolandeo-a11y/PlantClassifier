package com.codewithmosh.plantclassifier.crops;

import com.codewithmosh.plantclassifier.repository.SensorDataRepository;
import com.codewithmosh.plantclassifier.exception.SystemFailure;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import static com.codewithmosh.plantclassifier.crops.CropContracts.*;

@Service
public class CropAnalysisService {
    private final SensorDataRepository measurements;
    private final CropIdentificationProvider provider;
    private final double minTemperature, maxTemperature;
    private final CropCatalog catalog;
    private final CropEvaluator evaluator;
    private final CropRecommendationProvider recommendations;
    public CropAnalysisService(SensorDataRepository measurements, CropIdentificationProvider provider,
                               CropCatalog catalog, CropEvaluator evaluator, CropRecommendationProvider recommendations,
                               @Value("${sensor.temperature-min}") double minTemperature,
                               @Value("${sensor.temperature-max}") double maxTemperature) {
        this.measurements = measurements; this.provider = provider;
        this.catalog=catalog; this.evaluator=evaluator; this.recommendations=recommendations;
        this.minTemperature = minTemperature; this.maxTemperature = maxTemperature;
    }
    public Analysis analyze(AnalyzeRequest request) {
        // Defense in depth for callers other than MVC. Never pass raw instructions to the provider.
        if (request == null || request.cropName() == null || request.cropName().length() < 2
                || request.cropName().length() > 100 || !request.cropName().matches(NAME_PATTERN)
                || request.measurementId() == null || request.measurementId() <= 0)
            throw new SystemFailure(400, "crop-input", "Invalid crop name or measurement identifier");
        var row = measurements.findById(request.measurementId())
                .orElseThrow(() -> new SystemFailure(404, "measurement-not-found", "Measurement not found"));
        if (!valid(row.getPh(),0,14) || !valid(row.getHumidity(),0,100)
                || !valid(row.getTemperature(),minTemperature,maxTemperature)
                || (row.getSoilMoisture()!=null && !valid(row.getSoilMoisture(),0,100)))
            throw new SystemFailure(422,"measurement-invalid","Stored measurement has invalid sensor values");
        var measurement = new Measurement(row.getId(), row.getPh(), row.getTemperature(), row.getHumidity(),
                row.getSoilMoisture(), row.getCapturedAt(), row.getSimulated(), row.getPhSource(),
                row.getTemperatureSource(), row.getHumiditySource(), row.getSoilMoistureSource(), row.getSoilStatus());
        // Identification does not need sensor readings. No database transaction spans inference.
        var entry=catalog.find(request.cropName());
        Identification identity;
        String descriptionSource;
        if(entry.isPresent()) {
            identity=new Identification(Status.IDENTIFIED,entry.get().identity(),java.util.List.of());
            descriptionSource="LOCAL_DOCUMENTED_CATALOG";
        } else if(!catalog.suggestions(request.cropName()).isEmpty()) {
            identity=new Identification(Status.NEEDS_CLARIFICATION,null,catalog.suggestions(request.cropName()));
            descriptionSource="LOCAL_DOCUMENTED_CATALOG";
        } else {
            identity=provider.identify(request.cropName());
            if(identity.status()==Status.IDENTIFIED) entry=catalog.find(identity.crop().scientificName());
            descriptionSource="AI_GENERATED_UNVERIFIED";
            if(entry.isPresent()) {
                identity=new Identification(Status.IDENTIFIED,entry.get().identity(),java.util.List.of());
                descriptionSource="LOCAL_DOCUMENTED_CATALOG";
            }
        }
        var evaluated=evaluator.evaluate(measurement,entry);
        Interpretation interpretation;
        try { interpretation=recommendations.interpret(evaluated); }
        catch(SystemFailure unavailable) { interpretation=CropAdvice.fallback(evaluated); }
        var agronomy=new Agronomy(evaluated.catalogVersion(),evaluated.compatibility(),evaluated.variables(),
                interpretation,evaluated.limitations(),evaluated.sources());
        return new Analysis(request.cropName(),measurement,identity,descriptionSource,agronomy);
    }
    private static boolean valid(double value,double min,double max) {
        return Double.isFinite(value) && value>=min && value<=max;
    }
}
