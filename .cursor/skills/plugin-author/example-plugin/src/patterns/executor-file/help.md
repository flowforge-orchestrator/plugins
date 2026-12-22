# Gzip executor

## Purpose

Compresses a file of any size — reference for `file` ports and `ctx.files`.

## Inputs

| Field | Type | Port | Required |
| --- | --- | --- | --- |
| file | file | yes | yes |

## Outputs

| Field | Description |
| --- | --- |
| archive | Reference to the saved `.gz` file |

## Errors

The step fails when the file is missing or file-service is unreachable. A cancelled step saves nothing.

## Example

File from a form or another node → `plugin.example.gzip` → wire `archive` to the next node.
