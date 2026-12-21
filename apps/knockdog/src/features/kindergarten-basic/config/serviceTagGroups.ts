import { type DogService } from '@entities/kindergarten';

/** 서비스 유형 섹션에 보여 줄 강아지 서비스 코드 */
const SERVICE_TYPE_CODES: DogService[] = ['DAYCARE', 'HOTEL', 'GROOMING', 'TRAINING', 'REHABILITATION'];

/** 돌봄 환경 섹션에 보여 줄 강아지 서비스 코드 */
const CARE_ENVIRONMENT_CODES: DogService[] = ['STAY_24H', 'SPLIT_CLASS', 'WALK', 'TEMPERAMENT', 'BATH_SERVICE'];

export { SERVICE_TYPE_CODES, CARE_ENVIRONMENT_CODES };
