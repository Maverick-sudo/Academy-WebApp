import type { ExerciseStep } from '@/components/learn/InteractiveExercise'

export interface CcnaTopologyNode {
  id: string
  label: string
  role: string
  ip?: string
}

export interface CcnaTopologyLink {
  from: string
  to: string
  label: string
}

export interface CcnaFaultScenario {
  id: string
  name: string
  symptom: string
  rootCause: string
  fixCommands: string[]
}

export interface CcnaIosCommand {
  command: string
  purpose: string
}

export interface CcnaLabModule {
  id: string
  title: string
  protocolTag: string
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  estimatedTime: string
  summary: string
  topologyNodes: CcnaTopologyNode[]
  topologyLinks: CcnaTopologyLink[]
  faultScenarios: CcnaFaultScenario[]
  iosVerificationCommands: CcnaIosCommand[]
  exercise: {
    title: string
    objective: string
    steps: ExerciseStep[]
    verificationPrompt: string
    expectedAnswer: string
  }
  href: string
}

export const CCNA_LAB_MODULES: CcnaLabModule[] = [
  {
    id: 'ccna-vlan-trunking',
    title: 'VLANs & 802.1Q Trunking',
    protocolTag: '802.1Q / VLAN',
    difficulty: 'Beginner',
    estimatedTime: '20 min',
    summary:
      'Isolate broadcast domains with access VLANs, trunk tagged frames across inter-switch links with IEEE 802.1Q, and resolve native VLAN mismatches.',
    topologyNodes: [
      { id: 'SW1', label: 'SW1 (Access/Dist)', role: 'Layer 2 Switch', ip: '192.168.99.11/24' },
      { id: 'SW2', label: 'SW2 (Access/Dist)', role: 'Layer 2 Switch', ip: '192.168.99.12/24' },
      { id: 'PC1', label: 'PC1 (VLAN 10)', role: 'Endpoint Host', ip: '10.10.10.11/24' },
      { id: 'PC2', label: 'PC2 (VLAN 10)', role: 'Endpoint Host', ip: '10.10.10.12/24' },
    ],
    topologyLinks: [
      { from: 'SW1', to: 'SW2', label: 'Gi0/1 ↔ Gi0/1 · 802.1Q Trunk (VLANs 10,20,99)' },
      { from: 'PC1', to: 'SW1', label: 'Fa0/1 · Access VLAN 10' },
      { from: 'PC2', to: 'SW2', label: 'Fa0/1 · Access VLAN 10' },
    ],
    faultScenarios: [
      {
        id: 'native-vlan-mismatch',
        name: 'Native VLAN Mismatch on Trunk',
        symptom:
          'CDP logs "%CDP-4-NATIVE_VLAN_MISMATCH" on Gi0/1 and untagged management traffic drops between SW1 and SW2.',
        rootCause:
          'SW1 Gi0/1 is configured with native VLAN 99 while SW2 Gi0/1 still defaults to native VLAN 1.',
        fixCommands: [
          'SW2(config)# interface GigabitEthernet0/1',
          'SW2(config-if)# switchport trunk native vlan 99',
          'SW2(config-if)# end',
        ],
      },
      {
        id: 'vlan-pruned-from-trunk',
        name: 'VLAN 10 Missing from Trunk Allowed List',
        symptom:
          'PC1 (10.10.10.11) cannot ping PC2 (10.10.10.12) even though both access ports show up/up in VLAN 10.',
        rootCause:
          'SW1 Gi0/1 has "switchport trunk allowed vlan 20,99", silently filtering VLAN 10 frames across the trunk.',
        fixCommands: [
          'SW1(config)# interface GigabitEthernet0/1',
          'SW1(config-if)# switchport trunk allowed vlan add 10',
          'SW1(config-if)# end',
        ],
      },
    ],
    iosVerificationCommands: [
      { command: 'show vlan brief', purpose: 'Verify VLAN IDs, names, and access port assignments' },
      { command: 'show interfaces trunk', purpose: 'Inspect 802.1Q encapsulation, native VLAN, and allowed VLAN list' },
      { command: 'show interfaces Gi0/1 switchport', purpose: 'Confirm operational trunk mode vs. administrative mode' },
    ],
    exercise: {
      title: 'Diagnose & Repair 802.1Q Trunking',
      objective: 'Verify VLAN membership, identify a native/allowed VLAN mismatch, and restore PC1-to-PC2 Layer 2 reachability.',
      steps: [
        {
          instruction: 'Inspect active VLANs and confirm Fa0/1 on both SW1 and SW2 is assigned to VLAN 10.',
          command: 'show vlan brief',
          expectedOutput: '10   Engineering   active   Fa0/1',
          troubleshooting: 'If Fa0/1 is in VLAN 1, apply "switchport mode access" and "switchport access vlan 10".',
        },
        {
          instruction: 'Check the 802.1Q trunk status and native VLAN on Gi0/1 across SW1 and SW2.',
          command: 'show interfaces trunk',
          expectedOutput: 'Gi0/1   on   802.1q   trunking   99 (Vlans allowed: 10,20,99)',
        },
        {
          instruction: 'Add VLAN 10 to the trunk allowed list and align native VLAN 99 on both switches.',
          command: 'switchport trunk allowed vlan add 10',
          expectedOutput: 'PC1 (10.10.10.11) receives ICMP echo replies from PC2 (10.10.10.12).',
        },
      ],
      verificationPrompt: 'Which Cisco IOS command displays trunk encapsulation, native VLAN, and allowed VLANs per trunk port?',
      expectedAnswer: 'show interfaces trunk',
    },
    href: '/labs/studio/?scenario=ccna-vlan-trunking',
  },
  {
    id: 'ccna-stp-etherchannel',
    title: 'RSTP & LACP EtherChannel',
    protocolTag: 'RSTP / LACP',
    difficulty: 'Intermediate',
    estimatedTime: '25 min',
    summary:
      'Eliminate Layer 2 loops using Rapid PVST+ root bridge placement and aggregate redundant links into a single logical Port-Channel with LACP.',
    topologyNodes: [
      { id: 'SW-Core', label: 'SW-Core', role: 'Root Bridge (Priority 4096)', ip: '192.168.99.1/24' },
      { id: 'SW-Dist1', label: 'SW-Dist1', role: 'Distribution Switch', ip: '192.168.99.2/24' },
      { id: 'SW-Dist2', label: 'SW-Dist2', role: 'Distribution Switch', ip: '192.168.99.3/24' },
    ],
    topologyLinks: [
      { from: 'SW-Core', to: 'SW-Dist1', label: 'Po1 (Gi0/1-0/2) · LACP Active' },
      { from: 'SW-Core', to: 'SW-Dist2', label: 'Po2 (Gi0/3-0/4) · LACP Active' },
      { from: 'SW-Dist1', to: 'SW-Dist2', label: 'Gi0/5 ↔ Gi0/5 · Redundant Trunk (RSTP Altn/BLK)' },
    ],
    faultScenarios: [
      {
        id: 'lacp-passive-passive',
        name: 'LACP Passive-Passive Negotiation Stall',
        symptom:
          'Port-Channel 1 shows status (SD) down and member interfaces Gi0/1-0/2 remain standalone (I) instead of bundled (P).',
        rootCause:
          'Both SW-Core and SW-Dist1 are configured with "channel-group 1 mode passive", so neither switch initiates LACPDU negotiation.',
        fixCommands: [
          'SW-Core(config)# interface range GigabitEthernet0/1 - 2',
          'SW-Core(config-if-range)# channel-group 1 mode active',
          'SW-Core(config-if-range)# end',
        ],
      },
      {
        id: 'suboptimal-stp-root',
        name: 'Suboptimal Root Bridge Election',
        symptom:
          'SW-Dist2 becomes the Spanning Tree root bridge because of a lower MAC address, blocking the direct core uplink.',
        rootCause:
          'All three switches share the default bridge priority 32768; SW-Core was never configured as primary root.',
        fixCommands: [
          'SW-Core(config)# spanning-tree mode rapid-pvst',
          'SW-Core(config)# spanning-tree vlan 1,10,20,99 root primary',
          'SW-Core(config)# end',
        ],
      },
    ],
    iosVerificationCommands: [
      { command: 'show etherchannel summary', purpose: 'Verify Port-Channel flags (SU) and member port bundling (P)' },
      { command: 'show spanning-tree vlan 10', purpose: 'Confirm Root ID, Bridge ID, and port roles (Root/Desg/Altn)' },
      { command: 'show lacp neighbor', purpose: 'Inspect LACP partner system ID and operational key' },
    ],
    exercise: {
      title: 'Stabilize LACP Bundles & RSTP Root',
      objective: 'Converge Port-Channel 1 with LACP and ensure SW-Core holds the lowest STP bridge priority.',
      steps: [
        {
          instruction: 'Inspect EtherChannel bundle state on SW-Core to verify member port flags.',
          command: 'show etherchannel summary',
          expectedOutput: '1   Po1(SU)   LACP   Gi0/1(P)   Gi0/2(P)',
          troubleshooting: 'If ports show (I) standalone, ensure at least one side uses LACP mode active.',
        },
        {
          instruction: 'Verify RSTP mode and confirm SW-Core is the root bridge for VLAN 10.',
          command: 'show spanning-tree vlan 10',
          expectedOutput: 'This bridge is the root · Spanning tree enabled protocol rstp',
        },
        {
          instruction: 'Confirm the triangle link Gi0/5 between SW-Dist1 and SW-Dist2 places one side in Alternate/Blocking.',
          command: 'show spanning-tree interface Gi0/5',
          expectedOutput: 'Role: Altn   Sts: BLK   Type: P2p',
        },
      ],
      verificationPrompt: 'In "show etherchannel summary", which two-letter flag indicates a Layer 2 Port-Channel is in use and up?',
      expectedAnswer: 'SU',
    },
    href: '/labs/studio/?scenario=ccna-stp-etherchannel',
  },
  {
    id: 'ccna-intervlan-hsrp',
    title: 'Inter-VLAN SVIs & First-Hop Redundancy',
    protocolTag: 'SVI / HSRP',
    difficulty: 'Intermediate',
    estimatedTime: '25 min',
    summary:
      'Route between VLANs using Switch Virtual Interfaces (SVIs) on distribution switches and provide resilient default-gateway failover via HSRPv2.',
    topologyNodes: [
      { id: 'DSW-R3', label: 'DSW-R3 (Active HSRP)', role: 'L3 Distribution Switch', ip: '10.10.10.2/24 (VIP .1)' },
      { id: 'DSW-R4', label: 'DSW-R4 (Standby HSRP)', role: 'L3 Distribution Switch', ip: '10.10.10.3/24 (VIP .1)' },
      { id: 'ASW-1', label: 'ASW-1', role: 'L2 Access Switch', ip: '192.168.99.21/24' },
      { id: 'PC1', label: 'PC1 (VLAN 10)', role: 'Client Host', ip: '10.10.10.11/24' },
      { id: 'PC2', label: 'PC2 (VLAN 20)', role: 'Server Host', ip: '10.10.20.11/24' },
    ],
    topologyLinks: [
      { from: 'ASW-1', to: 'DSW-R3', label: 'Gi0/1 · 802.1Q Trunk (VLAN 10,20)' },
      { from: 'ASW-1', to: 'DSW-R4', label: 'Gi0/2 · 802.1Q Trunk (VLAN 10,20)' },
      { from: 'DSW-R3', to: 'DSW-R4', label: 'Gi0/3 · Distribution Interconnect' },
      { from: 'PC1', to: 'ASW-1', label: 'Fa0/1 · Access VLAN 10' },
      { from: 'PC2', to: 'ASW-1', label: 'Fa0/2 · Access VLAN 20' },
    ],
    faultScenarios: [
      {
        id: 'ip-routing-disabled',
        name: 'IP Routing Disabled on L3 Switch',
        symptom:
          'PC1 can ping the HSRP VIP 10.10.10.1, but traffic to PC2 (10.10.20.11) fails with destination unreachable.',
        rootCause:
          'DSW-R3 has SVI interfaces up/up for VLAN 10 and VLAN 20, but global "ip routing" was never enabled.',
        fixCommands: [
          'DSW-R3(config)# ip routing',
          'DSW-R3(config)# end',
        ],
      },
      {
        id: 'hsrp-preempt-missing',
        name: 'HSRP Preempt & Priority Misconfiguration',
        symptom:
          'After DSW-R3 recovers from a reboot, DSW-R4 remains Active HSRP router and traffic stays on the secondary path.',
        rootCause:
          'DSW-R3 has priority 110 configured on Vlan10, but lacks "standby 10 preempt" to reclaim Active status.',
        fixCommands: [
          'DSW-R3(config)# interface Vlan10',
          'DSW-R3(config-if)# standby version 2',
          'DSW-R3(config-if)# standby 10 priority 110',
          'DSW-R3(config-if)# standby 10 preempt',
        ],
      },
    ],
    iosVerificationCommands: [
      { command: 'show standby brief', purpose: 'Check HSRP group state (Active/Standby), priority, and virtual IP' },
      { command: 'show ip interface brief', purpose: 'Verify SVI Vlan10 and Vlan20 line/protocol up/up status' },
      { command: 'show ip route connected', purpose: 'Confirm L3 switch is routing directly connected VLAN subnets' },
    ],
    exercise: {
      title: 'Verify Inter-VLAN SVIs & HSRP Failover',
      objective: 'Confirm Layer 3 SVI routing and deterministic Active/Standby HSRP gateway ownership.',
      steps: [
        {
          instruction: 'Check HSRP group 10 and 20 states on DSW-R3 and DSW-R4.',
          command: 'show standby brief',
          expectedOutput: 'Vl10   10   110   P   Active   local   10.10.10.3   10.10.10.1',
          troubleshooting: 'Ensure both switches run "standby version 2" and matching virtual IP 10.10.10.1.',
        },
        {
          instruction: 'Confirm SVI interfaces and global IP routing are active on DSW-R3.',
          command: 'show ip route connected',
          expectedOutput: 'C   10.10.10.0/24 is directly connected, Vlan10 & C   10.10.20.0/24, Vlan20',
        },
        {
          instruction: 'Test inter-VLAN connectivity from PC1 (10.10.10.11) to PC2 (10.10.20.11).',
          command: 'ping 10.10.20.11',
          expectedOutput: 'Success rate is 100 percent (5/5).',
        },
      ],
      verificationPrompt: 'What global IOS command enables Layer 3 forwarding between SVIs on a multilayer switch?',
      expectedAnswer: 'ip routing',
    },
    href: '/labs/studio/?scenario=ccna-intervlan-hsrp',
  },
  {
    id: 'ccna-ospf-multiarea',
    title: 'OSPFv2 Adjacencies & Multi-Area Routing',
    protocolTag: 'OSPFv2',
    difficulty: 'Intermediate',
    estimatedTime: '30 min',
    summary:
      'Form OSPFv2 neighbor adjacencies across backbone Area 0 and stub/standard Area 1, tune reference bandwidth, and isolate passive LAN interfaces.',
    topologyNodes: [
      { id: 'R1', label: 'R1 (Internal Area 1)', role: 'OSPF Router (RID 1.1.1.1)', ip: '10.0.12.1/30' },
      { id: 'R2', label: 'R2 (ABR)', role: 'Area Border Router (RID 2.2.2.2)', ip: '10.0.12.2/30 & 10.0.23.1/30' },
      { id: 'R3', label: 'R3 (Backbone Area 0)', role: 'OSPF Router (RID 3.3.3.3)', ip: '10.0.23.2/30' },
      { id: 'PC1', label: 'PC1 (LAN Area 1)', role: 'Endpoint Host', ip: '192.168.1.10/24' },
      { id: 'PC2', label: 'PC2 (LAN Area 0)', role: 'Endpoint Host', ip: '192.168.3.10/24' },
    ],
    topologyLinks: [
      { from: 'PC1', to: 'R1', label: 'Gi0/1 · 192.168.1.1/24 (Area 1 · Passive)' },
      { from: 'R1', to: 'R2', label: 'Gi0/0 ↔ Gi0/0 · 10.0.12.0/30 (Area 1)' },
      { from: 'R2', to: 'R3', label: 'Gi0/1 ↔ Gi0/0 · 10.0.23.0/30 (Area 0)' },
      { from: 'R3', to: 'PC2', label: 'Gi0/1 · 192.168.3.1/24 (Area 0 · Passive)' },
    ],
    faultScenarios: [
      {
        id: 'ospf-area-mismatch',
        name: 'OSPF Area ID Mismatch Between R1 & R2',
        symptom:
          'R1 and R2 interfaces are up/up, but "show ip ospf neighbor" is empty and R1 never learns 192.168.3.0/24.',
        rootCause:
          'R1 Gi0/0 is advertised in Area 0 while R2 Gi0/0 is configured in Area 1, preventing Hello parameter agreement.',
        fixCommands: [
          'R1(config)# router ospf 1',
          'R1(config-router)# no network 10.0.12.0 0.0.0.3 area 0',
          'R1(config-router)# network 10.0.12.0 0.0.0.3 area 1',
        ],
      },
      {
        id: 'ospf-passive-transit',
        name: 'Passive-Interface Applied to Transit Link',
        symptom:
          'R2 and R3 drop from FULL state to DOWN after configuration hardening.',
        rootCause:
          '"passive-interface default" was applied on R2 without "no passive-interface Gi0/1", suppressing Hellos to R3.',
        fixCommands: [
          'R2(config)# router ospf 1',
          'R2(config-router)# no passive-interface GigabitEthernet0/1',
          'R2(config-router)# end',
        ],
      },
    ],
    iosVerificationCommands: [
      { command: 'show ip ospf neighbor', purpose: 'Verify neighbor Router IDs, FULL state, and DR/BDR roles' },
      { command: 'show ip route ospf', purpose: 'Inspect intra-area (O) and inter-area (O IA) learned prefixes' },
      { command: 'show ip ospf interface brief', purpose: 'Check area assignment, OSPF cost, and hello/dead timers' },
    ],
    exercise: {
      title: 'Troubleshoot Multi-Area OSPFv2',
      objective: 'Establish FULL adjacencies across Area 1 and Area 0 and verify inter-area (O IA) route propagation.',
      steps: [
        {
          instruction: 'Inspect OSPF neighbor adjacencies on the ABR (R2).',
          command: 'show ip ospf neighbor',
          expectedOutput: '1.1.1.1 (FULL/BDR) on Gi0/0 and 3.3.3.3 (FULL/DR) on Gi0/1.',
          troubleshooting: 'Check area IDs, subnet masks, hello/dead timers, and passive-interface settings.',
        },
        {
          instruction: 'Verify R1 receives the Area 0 LAN prefix as an inter-area route.',
          command: 'show ip route ospf',
          expectedOutput: 'O IA   192.168.3.0/24 [110/3] via 10.0.12.2, GigabitEthernet0/0',
        },
        {
          instruction: 'Confirm LAN interfaces Gi0/1 on R1 and R3 are passive so Hellos are not sent to hosts.',
          command: 'show ip ospf interface Gi0/1 | include Passive',
          expectedOutput: 'No Hellos (Passive interface)',
        },
      ],
      verificationPrompt: 'Which routing table code indicates an OSPF inter-area route advertised by an ABR?',
      expectedAnswer: 'O IA',
    },
    href: '/labs/studio/?scenario=ccna-ospf-multiarea',
  },
  {
    id: 'ccna-nat-pat',
    title: 'Dynamic PAT & Static NAT',
    protocolTag: 'NAT / PAT',
    difficulty: 'Intermediate',
    estimatedTime: '20 min',
    summary:
      'Translate private RFC 1918 addresses to a public edge IP using Port Address Translation (NAT Overload) and publish internal services with Static NAT.',
    topologyNodes: [
      { id: 'PC-Inside', label: 'PC-Inside', role: 'Internal Client', ip: '192.168.10.50/24' },
      { id: 'Edge-R1', label: 'Edge-R1', role: 'NAT Boundary Router', ip: '192.168.10.1/24 & 203.0.113.2/30' },
      { id: 'ISP-Host', label: 'ISP-Host', role: 'External Public Server', ip: '198.51.100.10/24' },
    ],
    topologyLinks: [
      { from: 'PC-Inside', to: 'Edge-R1', label: 'Gi0/0 · ip nat inside (192.168.10.0/24)' },
      { from: 'Edge-R1', to: 'ISP-Host', label: 'Gi0/1 · ip nat outside (203.0.113.0/30)' },
    ],
    faultScenarios: [
      {
        id: 'missing-nat-direction',
        name: 'Missing "ip nat inside / outside" Interface Tag',
        symptom:
          'PC-Inside pings to ISP-Host fail and "show ip nat translations" remains completely empty.',
        rootCause:
          'ACL 1 and "ip nat inside source list 1 interface Gi0/1 overload" are configured, but Gi0/0 lacks "ip nat inside".',
        fixCommands: [
          'Edge-R1(config)# interface GigabitEthernet0/0',
          'Edge-R1(config-if)# ip nat inside',
          'Edge-R1(config-if)# interface GigabitEthernet0/1',
          'Edge-R1(config-if)# ip nat outside',
        ],
      },
      {
        id: 'acl-wrong-wildcard',
        name: 'NAT ACL Wildcard Mask Inverted',
        symptom:
          'Only host 192.168.10.0 translates while 192.168.10.50 leaves Edge-R1 with an untranslated private source IP.',
        rootCause:
          'ACL 1 was entered with subnet mask 255.255.255.0 instead of wildcard 0.0.0.255.',
        fixCommands: [
          'Edge-R1(config)# no access-list 1',
          'Edge-R1(config)# access-list 1 permit 192.168.10.0 0.0.0.255',
          'Edge-R1(config)# end',
        ],
      },
    ],
    iosVerificationCommands: [
      { command: 'show ip nat translations', purpose: 'Inspect active inside local/global and outside local/global mappings' },
      { command: 'show ip nat statistics', purpose: 'Check inside/outside interface roles, hits, and misses' },
      { command: 'clear ip nat translation *', purpose: 'Flush stale dynamic PAT entries after editing NAT rules' },
    ],
    exercise: {
      title: 'Configure & Verify PAT Overload',
      objective: 'Tag NAT inside/outside boundaries, match the inside subnet via ACL, and confirm port-level translation.',
      steps: [
        {
          instruction: 'Verify inside and outside interface assignments on Edge-R1.',
          command: 'show ip nat statistics',
          expectedOutput: 'Outside interfaces: GigabitEthernet0/1 · Inside interfaces: GigabitEthernet0/0',
          troubleshooting: 'If either list is empty, apply "ip nat inside" or "ip nat outside" on the corresponding interface.',
        },
        {
          instruction: 'Initiate traffic from PC-Inside (192.168.10.50) to ISP-Host (198.51.100.10) and inspect translations.',
          command: 'show ip nat translations',
          expectedOutput: 'icmp 203.0.113.2:1024   192.168.10.50:1024   198.51.100.10:1024',
        },
        {
          instruction: 'Confirm the PAT rule uses the "overload" keyword for many-to-one port multiplexing.',
          command: 'show running-config | include ip nat',
          expectedOutput: 'ip nat inside source list 1 interface GigabitEthernet0/1 overload',
        },
      ],
      verificationPrompt: 'Which keyword at the end of an IOS NAT statement enables many-to-one Port Address Translation (PAT)?',
      expectedAnswer: 'overload',
    },
    href: '/labs/studio/?scenario=ccna-nat-pat',
  },
  {
    id: 'ccna-acl-hardening',
    title: 'Extended ACLs & Management Plane Hardening',
    protocolTag: 'ACL / SSH',
    difficulty: 'Advanced',
    estimatedTime: '25 min',
    summary:
      'Enforce least-privilege Layer 3/4 traffic filtering with Extended Named ACLs placed near the source and lock down VTY management access to SSHv2.',
    topologyNodes: [
      { id: 'Client', label: 'Client Workstation', role: 'User Subnet', ip: '10.10.10.25/24' },
      { id: 'Edge-R1', label: 'Edge-R1', role: 'Policy Enforcement Router', ip: '10.10.10.1/24 & 172.16.1.1/24' },
      { id: 'App-Srv', label: 'App-Srv (HTTPS)', role: 'Web Application Server', ip: '172.16.1.10/24' },
      { id: 'Admin-Srv', label: 'Admin-Srv (Jump Host)', role: 'Management Bastion', ip: '172.16.1.50/24' },
    ],
    topologyLinks: [
      { from: 'Client', to: 'Edge-R1', label: 'Gi0/0 · Inbound ACL APP_FILTER' },
      { from: 'Edge-R1', to: 'App-Srv', label: 'Gi0/1 · Server DMZ (172.16.1.0/24)' },
      { from: 'Edge-R1', to: 'Admin-Srv', label: 'Gi0/1 · SSH Management Source' },
    ],
    faultScenarios: [
      {
        id: 'implicit-deny-all',
        name: 'Implicit Deny Blocking Return/ICMP Traffic',
        symptom:
          'Client can reach App-Srv on TCP 443, but all other legitimate diagnostic ICMP and DNS traffic is silently dropped.',
        rootCause:
          'Extended ACL APP_FILTER permits TCP 443 to App-Srv but omits an explicit permit for ICMP echo/DNS before the implicit deny any.',
        fixCommands: [
          'Edge-R1(config)# ip access-list extended APP_FILTER',
          'Edge-R1(config-ext-nacl)# 20 permit icmp 10.10.10.0 0.0.0.255 172.16.1.0 0.0.0.255 echo',
          'Edge-R1(config-ext-nacl)# 30 deny ip any any log',
        ],
      },
      {
        id: 'telnet-exposed-vty',
        name: 'Telnet Still Permitted on VTY Lines',
        symptom:
          'Security audit flags Edge-R1 VTY 0 4 for accepting unencrypted Telnet logins from any subnet.',
        rootCause:
          'VTY lines lack "transport input ssh" and an "access-class MGMT_ONLY in" restriction.',
        fixCommands: [
          'Edge-R1(config)# ip access-list standard MGMT_ONLY',
          'Edge-R1(config-std-nacl)# permit host 172.16.1.50',
          'Edge-R1(config)# line vty 0 4',
          'Edge-R1(config-line)# transport input ssh',
          'Edge-R1(config-line)# access-class MGMT_ONLY in',
        ],
      },
    ],
    iosVerificationCommands: [
      { command: 'show access-lists', purpose: 'Inspect ACE sequence numbers and live packet match counters' },
      { command: 'show ip interface Gi0/0', purpose: 'Confirm inbound/outbound ACL attachment on the interface' },
      { command: 'show ip ssh', purpose: 'Verify SSHv2 is enabled and check authentication/timeout settings' },
    ],
    exercise: {
      title: 'Enforce Extended ACLs & VTY Hardening',
      objective: 'Verify extended ACL hit counters for HTTPS and ensure VTY lines accept SSH only from Admin-Srv.',
      steps: [
        {
          instruction: 'Inspect configured ACLs and check match counters on Edge-R1.',
          command: 'show access-lists',
          expectedOutput: '10 permit tcp 10.10.10.0 0.0.0.255 host 172.16.1.10 eq 443 (12 matches)',
          troubleshooting: 'Remember Extended ACLs should be placed closest to the traffic source (Gi0/0 inbound).',
        },
        {
          instruction: 'Verify Edge-R1 is running SSH version 2 for encrypted management.',
          command: 'show ip ssh',
          expectedOutput: 'SSH Enabled - version 2.0',
        },
        {
          instruction: 'Confirm VTY lines restrict transport to SSH and apply the MGMT_ONLY access-class.',
          command: 'show running-config | section line vty',
          expectedOutput: 'access-class MGMT_ONLY in · transport input ssh',
        },
      ],
      verificationPrompt: 'Which VTY line subcommand restricts remote management logins to SSH only (disabling Telnet)?',
      expectedAnswer: 'transport input ssh',
    },
    href: '/labs/studio/?scenario=ccna-acl-hardening',
  },
]

export function getCcnaLabById(id: string | null | undefined): CcnaLabModule | undefined {
  if (!id) return undefined
  return CCNA_LAB_MODULES.find((mod) => mod.id === id)
}
