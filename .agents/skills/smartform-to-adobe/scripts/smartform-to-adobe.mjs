#!/usr/bin/env node
// smartform-to-adobe v0.8.0：离线 SmartForm 布局 → Adobe 表单映射计划；不执行转换、不调用 ADS、不产出 PDF。
import { runFormBuildCli } from '../../../sap/toolkit/lib/form-build-cli.mjs';
runFormBuildCli(process.argv.slice(2), 'smartform-to-adobe');
