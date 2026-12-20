#!/usr/bin/env node
// smartform-preview v0.8.0：只读 SmartForm 布局快照 → 离线 SVG/HTML 打印布局预览；不连接 SAP、不调用 SAP 表单渲染/打印、不产出 PDF。
import { runFormPreviewCli } from '../../../sap/toolkit/lib/form-preview-cli.mjs';
runFormPreviewCli(process.argv.slice(2), 'smartform-preview');
