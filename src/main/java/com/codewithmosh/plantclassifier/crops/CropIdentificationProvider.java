package com.codewithmosh.plantclassifier.crops;

public interface CropIdentificationProvider {
    CropContracts.Identification identify(String cropName);
}
