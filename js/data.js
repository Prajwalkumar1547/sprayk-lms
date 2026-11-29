/**
 * SPRAYK LMS - Exact Curriculum Seed Data (v2)
 * Matches all 9 screenshots word-for-word:
 * - LAB Setup (6/6)
 * - Phase-1 : Networking Fundamentals (8/10)
 * - Phase-2 : Routing Protocols and Switching Technologies (0/15)
 * - Phase-3 : Security (0/3)
 * - Phase 4 : Monitoring Tools (0/4)
 * - Phase 5 : Wireless Networks (0/6)
 * - Sample Fresher Resume Templets. (0/6)
 * - Interview Questions (0/6)
 * - Real Time BMS project (0/1)
 * - CCNA(200-301) Telugu Playlist (0/1)
 * - Boot Sessions (0/3)
 * Total: 61 lessons, 14 completed (23%)
 */

window.SPRAYK_DATA_VERSION = 3;

window.SPRAYK_DEFAULT_DATA = {
  version: 3,
  user: {
    name: "Prajwal Kumar",
    displayName: "P.",
    email: "prajwalkumar1547@gmail.com",
    avatar: "PK",
    enrolledCoursesCount: 1,
    lessonsDoneCount: 14,
    purchasesCount: 1,
    currentDate: "SUNDAY, NOVEMBER 29",
    profileComplete: false
  },
  courses: [
    {
      id: "ccna-adv",
      title: "CCNA Advance Training",
      category: "Networking & Cisco Systems",
      instructor: "SPRAYK",
      totalLessons: 61,
      completedLessons: 14,
      progressPercentage: 23,
      duration: "1 hour, 50 minutes",
      thumbnail: "assets/ccna-banner.svg",
      rating: 0,
      description: "Comprehensive CCNA 200-301 preparation with hands-on GNS3 labs, routing protocols, switching, security, monitoring, wireless networks, resumes, and real-time projects.",
      sections: [
        {
          id: "sec-lab-setup",
          title: "LAB Setup",
          durationLabel: "1 hour, 50 minutes",
          isOpen: true,
          lessons: [
            {
              id: "les-1",
              title: "GNS3 Installation process for LAB part-1 | CCNA & Juniper",
              type: "video",
              duration: "20 minutes",
              completed: true,
              videoType: "youtube",
              videoUrl: "",
              materials: []
            },
            {
              id: "les-2",
              title: "Installing GNS3 for Windows to do LAB's part-2 | CCNA & Juniper",
              type: "video",
              duration: "45 minutes",
              completed: true,
              videoType: "youtube",
              videoUrl: "",
              materials: []
            },
            {
              id: "les-3",
              title: "Add IOS router image in GNS3 step by step process",
              type: "video",
              duration: "45 minutes",
              completed: true,
              videoType: "youtube",
              videoUrl: "",
              materials: []
            },
            {
              id: "les-4",
              title: "Cisco packet tracer installation process step by step",
              type: "video",
              duration: "",
              completed: true,
              videoType: "youtube",
              videoUrl: "",
              materials: []
            },
            {
              id: "les-5",
              title: "Step-by-Step Guide to Configure MobaXterm as the Default Console in GNS3",
              type: "materials",
              duration: "",
              completed: true,
              materials: []
            },
            {
              id: "les-6",
              title: "cisco-iol-installation-lab-setup (1)",
              type: "materials",
              duration: "",
              completed: true,
              materials: []
            }
          ]
        },
        {
          id: "sec-phase-1",
          title: "Phase-1 : Networking Fundamentals",
          isOpen: false,
          lessons: [
            {
              id: "les-7",
              title: "Day -1 - OSI and TCP-IP reference models | Data Packet flow |",
              type: "video",
              duration: "",
              completed: true,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-8",
              title: "Day-2 | Broadcast domain, collision domain, IP address ranges",
              type: "video",
              duration: "",
              completed: true,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-9",
              title: "Day - 3 | What is Subnetting? Part-1 Why we need AND operation?",
              type: "video",
              duration: "",
              completed: true,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-10",
              title: "Day-4 | Subnetting Part-2 with Exercises | Step-by-Step Easy Method",
              type: "video",
              duration: "",
              completed: true,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-11",
              title: "Day-5 | how PING and ARP works? | Gratuitous ARP, Proxy ARP, Reverse ARP",
              type: "video",
              duration: "",
              completed: true,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-12",
              title: "Day-6 | DNS & TCP step by step process with Live packet capture",
              type: "video",
              duration: "",
              completed: true,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-13",
              title: "Day-7 | Product hardware training | device console |",
              type: "video",
              duration: "",
              completed: true,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-14",
              title: "Day-8: TCP 3 way handshake LAB with SSH & Telnet Services",
              type: "video",
              duration: "",
              completed: true,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-15",
              title: "Day-9 | What is DHCP? DORA process with packet capture analysis |",
              type: "video",
              duration: "",
              completed: false,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-16",
              title: "MTU vs MSS Interview Questions and Answers",
              type: "video",
              duration: "",
              completed: false,
              videoUrl: "",
              materials: []
            }
          ]
        },
        {
          id: "sec-phase-2",
          title: "Phase-2 : Routing Protocols and Switching Technologies",
          isOpen: false,
          lessons: [
            { id: "les-17", title: "Day-10 Static routing & Default routing , (SBI Bank real-time projects)", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-18", title: "Day-11 | Introduction to Dynamic routing protocols | OSPF Multi Area configuration", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-19", title: "Day - 12 | OSPF Adjacency Process | OSPF states", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-20", title: "Day-13: why we called area 0 as backbone area, OSPF Type-2 and Type-3 LSA's | DR and BDR", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-21", title: "Day-14: OSPF Realtime Project | Type-3,4 and 5 LSA'S | Redistribution | OE1, OE2 routes", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-22", title: "Day-15: OSPF Stubby Area, totally stubby area and NSSA Area", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-23", title: "Day-16: What is Traceroute & Packet level explanation", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-24", title: "Day-17: EIGRP, VRRP & HSRP & VRRP Real-time LAB with EIGRP", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-25", title: "Day-18: How switch avoid loop? STP, RSTP and STP port blocking process", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-26", title: "Day-19: STP Features, Portfast, BPDU Gaurd & Filter, Root Guard with P1 tickets", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-27", title: "Day-20: What is VLAN? Access & Trunk port? Inter-VLAN Routing & SVI", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-28", title: "Day-21: VTP, Ether-channel with LACP,PAGP & LLDP, CDP & Native", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-29", title: "Day-22: BGP States | BGP messages with Packet level explanation | IBGP & EBGP Lab", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-30", title: "Day-23: IBGP Configuration & EBGP multi-hop, next-hop-self & BGP Advertisement Rules", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-31", title: "Day-24: BGP Split-horizon rule & AS Path Prepend, BGP Synchronization Rule", type: "video", duration: "", completed: false, videoUrl: "", materials: [] }
          ]
        },
        {
          id: "sec-phase-3",
          title: "Phase-3 : Security",
          isOpen: false,
          lessons: [
            { id: "les-32", title: "ACL's (Access Control List) & Route Maps", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-33", title: "IPsec - Internet Protocol Security | Phase-1 & Phase-2", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-34", title: "Network Address Translation | Static & Dynamic & PAT", type: "video", duration: "", completed: false, videoUrl: "", materials: [] }
          ]
        },
        {
          id: "sec-phase-4",
          title: "Phase 4 : Monitoring Tools",
          isOpen: false,
          lessons: [
            {
              id: "les-35",
              title: "IT Ticketing tools | P1 P2 P3 P4 Priority | Manual Automation Tickets",
              type: "video",
              duration: "",
              completed: false,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-36",
              title: "SNMP, MIB | Complete Network Monitoring with Zabbix & Grafana",
              type: "video",
              duration: "",
              completed: false,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-37",
              title: "Adding Cisco Devices to a Monitoring Tool | How Monitoring Tool Work?",
              type: "video",
              duration: "",
              completed: false,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-38",
              title: "Ticketing Tools & Monitoring tools | SNMP v1/v2c/v3 | Cisco & Juniper SNMP configurations",
              type: "video",
              duration: "",
              completed: false,
              videoUrl: "",
              materials: []
            }
          ]
        },
        {
          id: "sec-phase-5",
          title: "Phase 5 : Wireless Networks",
          isOpen: false,
          lessons: [
            { id: "les-39", title: "Day 1 - Introduction to Wireless Networks", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-40", title: "Day 2 - Features of Wireless Networks", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-41", title: "Day 3 - Standalone AP and AP Groups Lab", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-42", title: "Day 4 - Flex-Connect Mode Lab and Cisco Meraki Cloud Controller", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-43", title: "Day 5 - VLAN Mapping Lab", type: "video", duration: "", completed: false, videoUrl: "", materials: [] },
            { id: "les-44", title: "Day 6 - Access Point Upgradation", type: "video", duration: "", completed: false, videoUrl: "", materials: [] }
          ]
        },
        {
          id: "sec-resume",
          title: "Sample Fresher Resume Templets.",
          isOpen: false,
          lessons: [
            { id: "les-45", title: "Resume - 1", type: "materials", duration: "", completed: false, materials: [] },
            { id: "les-46", title: "Resume - 2", type: "materials", duration: "", completed: false, materials: [] },
            { id: "les-47", title: "Resume - 3", type: "materials", duration: "", completed: false, materials: [] },
            { id: "les-48", title: "Resume - 4", type: "materials", duration: "", completed: false, materials: [] },
            { id: "les-49", title: "Resume - 5", type: "materials", duration: "", completed: false, materials: [] },
            { id: "les-50", title: "Resume Templates", type: "video", duration: "", completed: false, videoUrl: "", materials: [] }
          ]
        },
        {
          id: "sec-interview",
          title: "Interview Questions",
          isOpen: false,
          lessons: [
            { id: "les-51", title: "Phase 1 Network Fundamentals Interview Questions", type: "materials", duration: "", completed: false, materials: [] },
            { id: "les-52", title: "Phase 2 Routing And Switching scenario based Interview Questions", type: "materials", duration: "", completed: false, materials: [] },
            { id: "les-53", title: "ACL's Interview Questions", type: "materials", duration: "", completed: false, materials: [] },
            { id: "les-54", title: "Hardware Issues Interview Questions", type: "materials", duration: "", completed: false, materials: [] },
            { id: "les-55", title: "CCNA Commands Sheet", type: "materials", duration: "", completed: false, materials: [] },
            { id: "les-56", title: "MTU vs MSS | Interview Question", type: "video", duration: "", completed: false, videoUrl: "", materials: [] }
          ]
        },
        {
          id: "sec-bms",
          title: "Real Time BMS project",
          isOpen: false,
          lessons: [
            {
              id: "les-57",
              title: "Realtime project with VLAN's Trunk and SVI's",
              type: "video",
              duration: "",
              completed: false,
              videoUrl: "",
              materials: []
            }
          ]
        },
        {
          id: "sec-telugu",
          title: "CCNA(200-301) Telugu Playlist",
          isOpen: false,
          lessons: [
            {
              id: "les-58",
              title: "Telugu Recorded Sessions",
              type: "video",
              duration: "",
              completed: false,
              videoUrl: "",
              materials: []
            }
          ]
        },
        {
          id: "sec-boot",
          title: "Boot Sessions",
          isOpen: false,
          lessons: [
            {
              id: "les-59",
              title: "TCP Part - 1",
              type: "video",
              duration: "",
              completed: false,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-60",
              title: "TCP Part - 2",
              type: "video",
              duration: "",
              completed: false,
              videoUrl: "",
              materials: []
            },
            {
              id: "les-61",
              title: "IOS Upgradation",
              type: "materials",
              duration: "",
              completed: false,
              materials: []
            }
          ]
        }
      ]
    }
  ]
};
