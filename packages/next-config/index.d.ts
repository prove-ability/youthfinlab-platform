import type { NextConfig } from "next";

export declare const DEFAULT_REACT_COMPILER: boolean;

export interface SharedNextConfigOptions {
  /**
   * 앱별 React Compiler 활성화 여부.
   * 미지정 시 `DEFAULT_REACT_COMPILER` 값을 따릅니다.
   */
  reactCompiler?: boolean;
}

export declare function createNextConfig(
  config?: NextConfig,
  options?: SharedNextConfigOptions,
): NextConfig;
