type ProductType = 'MEMBERSHIP' | 'MONTHLY_TICKET' | 'COUNT_TICKET';

interface ProductItem {
  /** 표시용 가격 문자열(예: '720,000원'). 가격이 0 이하이거나 없으면 BE가 null로 내려 준다 */
  price: string | null;
  /** 횟수 또는 이용 시간(예: '5회'). 없으면 null */
  count?: string | null;
  /** 체중 구간(예: '~5kg'). 없으면 null */
  weightSection?: string | null;
}

interface ProductCategory {
  productName: string;
  products: ProductItem[];
}

interface PricingInfo {
  productType: ProductType[];
  productCategories: ProductCategory[];
  phoneNumber?: string;
  priceImages: string[];
  lastUpdatedAt: string;
}

export type { PricingInfo, ProductType, ProductCategory, ProductItem };
