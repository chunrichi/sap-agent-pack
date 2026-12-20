#!/usr/bin/env node
// role-matrix v0.6.0：只读角色与授权设计快照 → T-code 矩阵与 SoD 线索报告；不连接 SAP、不写 SAP。
import { runRoleMatrixCli } from '../../../sap/toolkit/lib/role-matrix-cli.mjs';
runRoleMatrixCli(process.argv.slice(2));
