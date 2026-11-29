import { httpClient } from './httpClient';
import { createCropsApi } from './cropRequest';

export const cropsApi = createCropsApi(httpClient);
