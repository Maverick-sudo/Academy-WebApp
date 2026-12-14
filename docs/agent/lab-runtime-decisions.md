# Lab Runtime Cost & Architecture Decisions

Status: **Recorded** (2026-12-14). Captures the explored execution routes for free-tier hands-on training on a single EC2 host.

## Evaluated Routes (Single EC2 Host)

| Dimension | EVE-NG / QEMU (Cisco IOSv / vIOS-L2) | Stage 4B: Docker + BIRD/FRR (`academy-lab-frr`) | Stage 4C: KVM MicroVM |
|---|---|---|---|
| **EC2 Requirement** | Requires nested KVM (`/dev/kvm`) → AWS `.metal` instance (~$1,100+/mo) or slow software TCG emulation | Runs on standard non-metal EC2 (`t3.medium` ~$30/mo or `c7i-flex.large` ~$50/mo) | Requires KVM / bare-metal for hardware VMs |
| **RAM per 5-Node Lab** | ~2.5–5 GB RAM (512 MB–1 GB per QEMU router) | **~500 MB RAM total** (96–128 MB per container) | ~512 MB–1 GB per VM |
| **Boot Time** | 45–120 seconds | **1–2 seconds** | 2–5 seconds |
| **Concurrent Free Users (8 GB EC2)** | 1–2 users max before OOM | **10–15 concurrent topology sessions** | 3–6 sessions |
| **Licensing / Redistribution** | Cisco IOSv / NX-OS images cannot be legally redistributed or hosted for free public learners | **100% open-source** (Alpine + BIRD 2 / FRR + iproute2) | Open-source Linux rootfs |
| **Ansible Automation Labs** | Heavy (QEMU + SSH/management bridge) | **Lightweight:** add 1 Ansible controller container on the same `--internal` Docker network | Unnecessary overhead |

## Binding Free-Tier Strategy

1. **Tier 1 ($0 server cost):** Browser-only `CcnaScenarioWorkbench`, `NetworkTopologySim`, and `TerminalPrototype` in `Academy` for immediate zero-backend practice.
2. **Tier 2 (~$30–$50/mo non-metal EC2):** Stage 4B `academy-lab-frr` Docker topologies (`mode: "topology"`) for `ccna-*`, `ospf-*`, `bgp-*`, `vlan-*`, and future Ansible-over-Docker labs, enforced with per-user quotas and idle TTL reaping in `Academy-Lab-Engine`.
3. **Tier 3 ($0 AWS cost, local):** Keep Packet Tracer `.pkt` downloads (and optional future EVE-NG / Containerlab exports) for learners running Cisco IOS CLI locally on their own machines.
4. **Tier 4 (Auth-gated):** Reserve Stage 4C MicroVMs (`mode: "microvm"`) behind GitHub OAuth + strict concurrency caps strictly for untrusted offensive security labs (`sec-*`). Do not require MicroVM boots for CCNA or Ansible networking labs.
