#!/usr/bin/env python3
"""Generate wemessenger-openapi-for-dify.yaml from WeMessenger swagger 2 spec.

Dify custom tools only expose top-level requestBody properties. WeMessenger's
POST body uses nested objects (form.id, to.category, ...). This generator copies
the flattened query parameters from each GET operation into the matching POST
operation's requestBody schema so Dify shows every field (form.id, form.title,
form.lock_after, ...).

Pair with dotted-key body assembly in api/core/tools/custom_tool/tool.py.
"""

from __future__ import annotations

import copy
from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parent
SWAGGER_PATH = ROOT / 'swagger: "2.yaml'
OUTPUT_PATH = ROOT / "wemessenger-openapi-for-dify.yaml"

# POST operations to export; skip duplicate GET-only tools and unavailable APIs.
INCLUDE_POST_OPERATIONS = {
    "/v2/{token}/getMe": "getMe",
    "/v2/{token}/sendMessage": "sendMessage",
    "/v2/{token}/setWebhook": "setWebhook",
    "/v2/{token}/setInfo": "setInfo",
    "/v2/{token}/editMessage": "editMessage",
    "/v2/{token}/deleteMessage": "deleteMessage",
    "/v2/{token}/getAuthToken": "getAuthToken",
    "/v2/{token}/batchedSendMessage": "batchedSendMessage",
    "/v2/{token}/getPaymentInformation": "getPaymentInformation",
    "/v2/{token}/createPayment": "createPayment",
    "/v2/{token}/trumpet": "trumpet",
    "/v2/{token}/batchedTrumpet": "batchedTrumpet",
    "/v2/getWebviewAuthPublicKey": "getWebviewAuthPublicKey",
}

# Complex array fields not present as GET query params in grpc-gateway swagger.
EXTRA_BODY_PROPERTIES: dict[str, dict[str, Any]] = {
    "/v2/{token}/sendMessage": {
        "form.fields": {
            "type": "string",
            "description": (
                "JSON array of FormField objects (models.Form.fields). "
                'Example: [{"id":"name","text_field":{"placeholder":"Your name"}}]'
            ),
        },
    },
    "/v2/{token}/editMessage": {
        "form.fields": {
            "type": "string",
            "description": (
                "JSON array of FormField objects (models.Form.fields). "
                'Example: [{"id":"name","text_field":{"placeholder":"Your name"}}]'
            ),
        },
    },
}


def _swagger_type_to_oas3(param: dict[str, Any]) -> dict[str, Any]:
    schema: dict[str, Any] = {}
    if "type" in param:
        schema["type"] = param["type"]
    if "format" in param:
        schema["format"] = param["format"]
    if "enum" in param:
        schema["enum"] = param["enum"]
    if "default" in param:
        schema["default"] = param["default"]
    if param.get("type") == "array":
        items = param.get("items") or {"type": "string"}
        schema["items"] = copy.deepcopy(items)
    if param.get("description"):
        schema["description"] = param["description"]
    return schema


def _flattened_body_schema(get_parameters: list[dict[str, Any]]) -> dict[str, Any]:
    properties: dict[str, Any] = {}
    required: list[str] = []
    for param in get_parameters:
        location = param.get("in")
        name = param.get("name", "")
        if location in {"path", "header", "cookie"}:
            continue
        if location != "query":
            continue
        if name in {"token", "body"} or name.startswith("token."):
            continue
        properties[name] = _swagger_type_to_oas3(param)
        if param.get("required"):
            required.append(name)
    schema: dict[str, Any] = {
        "type": "object",
        "properties": properties,
        "x-dify-assemble-dotted-keys": True,
    }
    if required:
        schema["required"] = required
    return schema


def _path_parameters(get_parameters: list[dict[str, Any]]) -> list[dict[str, Any]]:
    params: list[dict[str, Any]] = []
    for param in get_parameters:
        if param.get("in") != "path":
            continue
        entry = {
            "name": param["name"],
            "in": "path",
            "required": bool(param.get("required", False)),
            "schema": _swagger_type_to_oas3(param),
        }
        if param.get("description"):
            entry["description"] = param["description"]
        params.append(entry)
    return params


def _rewrite_refs(node: Any) -> Any:
    if isinstance(node, dict):
        if "$ref" in node and isinstance(node["$ref"], str):
            ref = node["$ref"]
            if ref.startswith("#/definitions/"):
                node["$ref"] = "#/components/schemas/" + ref[len("#/definitions/") :]
        return {k: _rewrite_refs(v) for k, v in node.items()}
    if isinstance(node, list):
        return [_rewrite_refs(v) for v in node]
    return node


def generate(swagger: dict[str, Any]) -> dict[str, Any]:
    paths: dict[str, Any] = {}
    components_schemas: dict[str, Any] = {}

    for def_name, definition in (swagger.get("definitions") or {}).items():
        components_schemas[def_name] = _rewrite_refs(copy.deepcopy(definition))

    for path, path_item in swagger.get("paths", {}).items():
        post = path_item.get("post")
        if not post or path not in INCLUDE_POST_OPERATIONS:
            continue

        get = path_item.get("get")
        get_parameters = (get or {}).get("parameters") or post.get("parameters") or []

        operation_id = INCLUDE_POST_OPERATIONS[path]
        summary = (post.get("summary") or "").strip() or operation_id
        description = (post.get("description") or "").strip()

        operation: dict[str, Any] = {
            "operationId": operation_id,
            "summary": summary,
            "description": description,
            "parameters": _path_parameters(get_parameters),
            "responses": {
                "200": {
                    "description": "OK",
                    "content": {"application/json": {"schema": {"type": "object"}}},
                }
            },
        }

        # batchedSendMessage keeps the original body schema (array of requests).
        if path == "/v2/{token}/batchedSendMessage":
            body_param = next((p for p in post.get("parameters", []) if p.get("in") == "body"), None)
            if body_param:
                operation["requestBody"] = {
                    "required": True,
                    "content": {
                        "application/json": {
                            "schema": _rewrite_refs(copy.deepcopy(body_param.get("schema") or {"type": "object"}))
                        }
                    },
                }
        elif path == "/v2/{token}/getMe":
            operation["requestBody"] = {
                "required": False,
                "content": {"application/json": {"schema": {"type": "object"}}},
            }
        elif get:
            schema = _flattened_body_schema(get_parameters)
            for name, prop in EXTRA_BODY_PROPERTIES.get(path, {}).items():
                schema["properties"][name] = prop
            operation["requestBody"] = {
                "required": False,
                "content": {
                    "application/json": {
                        "schema": schema,
                    }
                },
            }
        else:
            body_param = next((p for p in post.get("parameters", []) if p.get("in") == "body"), None)
            if body_param:
                operation["requestBody"] = {
                    "required": True,
                    "content": {
                        "application/json": {
                            "schema": _rewrite_refs(copy.deepcopy(body_param.get("schema") or {"type": "object"}))
                        }
                    },
                }

        paths[path] = {"post": operation}

    return {
        "openapi": "3.0.3",
        "info": {
            "title": "WeMessenger Bot API",
            "description": (
                "WeMessenger Bot API for Dify Custom Tool (Swagger as Tool). "
                "Flattened from official swagger/models (v1.15.58). "
                "Nested fields use dot notation (form.id, form.title, to.category, ...)."
            ),
            "version": "1.15.58",
        },
        "servers": [
            {"url": "http://host.docker.internal:8765", "description": "Local mock"},
            {"url": "https://api.wemessenger.ir", "description": "Live API"},
        ],
        "paths": paths,
        "components": {"schemas": components_schemas},
    }


def main() -> None:
    swagger = yaml.safe_load(SWAGGER_PATH.read_text(encoding="utf-8"))
    spec = generate(swagger)
    OUTPUT_PATH.write_text(
        yaml.safe_dump(spec, sort_keys=False, allow_unicode=True, width=120),
        encoding="utf-8",
    )
    send = spec["paths"]["/v2/{token}/sendMessage"]["post"]
    body_props = send["requestBody"]["content"]["application/json"]["schema"]["properties"]
    form_keys = sorted(k for k in body_props if k.startswith("form."))
    print(f"Wrote {OUTPUT_PATH}")
    print(f"sendMessage body fields: {len(body_props)} (form.*: {form_keys})")


if __name__ == "__main__":
    main()
