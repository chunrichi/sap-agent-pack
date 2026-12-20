#!/usr/bin/env node
// config-doc v0.7.0：配置快照 → 中文只读配置文档；不连接 SAP、不读取实时 IMG、不修改配置或快照。
import { runConfigDocCli } from '../../../sap/toolkit/lib/config-doc-cli.mjs';

runConfigDocCli(process.argv.slice(2));
