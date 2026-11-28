import type { Environment } from "./calculate-price";

export interface ShootSelection {
  duration: number;
  peopleCount: number;
  environment: Environment;
  propIds: string[];
}
