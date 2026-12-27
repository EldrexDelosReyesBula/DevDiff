#!/usr/bin/env node
import { createDevDiffCore } from "@eldrex/core";
import { GitSource } from "@eldrex/git-source";
import { TextChangeAnalyzer } from "@eldrex/analyzers";
import { createCli } from "./cli";

const core = createDevDiffCore({
  source: new GitSource(),
  analyzers: [new TextChangeAnalyzer()],
});

createCli(core).parseAsync(process.argv);
