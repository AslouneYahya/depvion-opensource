import type { Dependency, Ecosystem } from "../types";

export interface DependencyParser {
  ecosystem: Ecosystem;
  /** Returns true if this parser can handle the given filename. */
  matches(filename: string): boolean;
  /** Parse a dependency-manifest string into a flat dependency list. */
  parse(content: string): Dependency[];
}
