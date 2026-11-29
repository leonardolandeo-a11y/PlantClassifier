package com.codewithmosh.plantclassifier.crops;

public interface CropRecommendationProvider {
    CropContracts.Interpretation interpret(CropContracts.Agronomy evaluation);
}
