#!/usr/bin/env node
// abap-to-spec v0.8.0：只读消费 ABAP 源码快照，生成带行号的启发式规格观察报告；不连接 SAP、不编译、不修改源码。
import { runAbapSpecCli } from '../../../sap/toolkit/lib/abap-to-spec-cli.mjs';
runAbapSpecCli(process.argv.slice(2));
