export default function useColor(isTTY, env) {
  return Boolean(isTTY && !("NO_COLOR" in env));
}
