# Always use Docker. Never run npm/node on the host.
DOCKER ?= /Applications/Docker.app/Contents/Resources/bin/docker
export PATH := /Applications/Docker.app/Contents/Resources/bin:$(PATH)
C = $(DOCKER) compose

.PHONY: image dev test lint build check add lock clean
image: ; $(C) build
# --renew-anon-volumes: pick up new dependencies after make add (node_modules lives in an anonymous volume).
dev:   ; $(C) up --renew-anon-volumes dev
# -T: no TTY, so the targets also work from scripts, hooks and CI without hanging.
test:  ; $(C) run --rm -T test
lint:  ; $(C) run --rm -T lint
build: ; $(C) run --rm -T build
check: lint test build
# make add PKG="zustand" or make add PKG="-D some-dev-pkg"
# Only package.json and package-lock.json change on the host; node_modules is rebuilt inside the image.
add:   ; $(DOCKER) run --rm -v "$(PWD)":/app -w /app node:26-alpine npm install $(PKG) --package-lock-only --no-audit --no-fund && $(C) build
lock:  ; $(DOCKER) run --rm -v "$(PWD)":/app -w /app node:26-alpine npm install --package-lock-only --no-audit --no-fund
clean: ; $(C) down --rmi local --volumes --remove-orphans
# Rebuild storm tracks from NOAA HURDAT2 (Python 3.14 in Docker, stdlib only)
.PHONY: storms
storms: ; $(DOCKER) run --rm -v "$(PWD)":/app -w /app python:3.14-slim python scripts/build_storms.py
# End-to-end tests; screenshots land in ./e2e-artifacts
.PHONY: e2e
e2e:
	$(DOCKER) build -f Dockerfile.e2e -t duppy-storm:e2e .
	mkdir -p e2e-artifacts && $(DOCKER) run --rm --ipc=host -v "$(PWD)/e2e-artifacts":/app/e2e-artifacts duppy-storm:e2e
# Optimise the original art pack in assets-src/ into public/img (sharp in a throwaway container)
.PHONY: images
images: ; $(DOCKER) run --rm -v "$(PWD)":/app -w /app node:26 sh -c "npm i --silent --no-audit --no-fund --prefix /tmp/sharp sharp && node scripts/optimize-images.mjs"
# Demo video: raw Full HD clips with sound in demo-video/raw (never edited), the cut in demo-video/
.PHONY: demo-image demo-record demo-edit
demo-image: ; $(DOCKER) build -f Dockerfile.demo -t duppy-storm:demo .
demo-record: demo-image
	$(DOCKER) run --rm --ipc=host --shm-size=2g -v "$(PWD)":/app -v /app/node_modules duppy-storm:demo sh scripts/demo/record.sh $(CLIPS)
demo-edit:
	$(DOCKER) run --rm --ipc=host -v "$(PWD)":/app -v /app/node_modules duppy-storm:demo sh scripts/demo/edit.sh
