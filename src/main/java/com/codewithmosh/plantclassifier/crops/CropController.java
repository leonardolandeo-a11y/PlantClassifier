package com.codewithmosh.plantclassifier.crops;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/crops")
public class CropController {
    private final CropAnalysisService service;
    public CropController(CropAnalysisService service) { this.service = service; }
    @PostMapping("/analyze")
    public CropContracts.Analysis analyze(@Valid @RequestBody CropContracts.AnalyzeRequest request) {
        return service.analyze(request);
    }
}
