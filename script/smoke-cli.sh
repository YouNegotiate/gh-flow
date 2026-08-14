#!/usr/bin/env bash

set -euo pipefail

if (( $# < 2 )); then
  echo "Usage: smoke-cli.sh <vX.Y.Z> <command> [arguments...]" >&2
  exit 2
fi

release_tag="$1"
shift

if [[ "$release_tag" != v* || "$release_tag" == "v" ]]; then
  echo "Expected a release tag beginning with v, received: $release_tag" >&2
  exit 2
fi

expected_version="gh-flow ${release_tag#v}"
actual_version="$("$@" version)"

if [[ "$actual_version" != "$expected_version" ]]; then
  echo "Version smoke test failed." >&2
  echo "Expected: $expected_version" >&2
  echo "Actual:   $actual_version" >&2
  exit 1
fi

help_output="$("$@" --help)"

if [[ "$help_output" != *"Usage:"* || "$help_output" != *"gh flow version"* ]]; then
  echo "Help smoke test failed: expected usage text was not found." >&2
  exit 1
fi

echo "Smoke test passed: $actual_version"
