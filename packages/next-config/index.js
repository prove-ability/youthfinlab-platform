/**
 * 모노레포 공통 Next.js 설정 빌더.
 *
 * - 추후 전체 앱에 React Compiler를 일괄 활성화하려면
 *   아래 `DEFAULT_REACT_COMPILER`를 `true`로 변경하세요.
 * - 특정 앱만 먼저 활성화하거나 임시 제외하려면
 *   `createNextConfig(config, { reactCompiler: true | false })`를 사용하세요.
 * - `babel-plugin-react-compiler`는 루트 `package.json` `devDependencies`에서 공통 관리합니다.
 */
export const DEFAULT_REACT_COMPILER = false;

/**
 * @param {import("next").NextConfig} [config]
 * @param {{ reactCompiler?: boolean }} [options]
 * @returns {import("next").NextConfig}
 */
export function createNextConfig(config = {}, options = {}) {
  const reactCompiler =
    config.reactCompiler ?? options.reactCompiler ?? DEFAULT_REACT_COMPILER;

  return {
    ...config,
    ...(reactCompiler ? { reactCompiler: true } : {}),
  };
}
