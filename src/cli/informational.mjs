import help from "./help.mjs";

export default function informational(command, version) {
  if (command.help) return help;
  if (command.version) return version;
}
