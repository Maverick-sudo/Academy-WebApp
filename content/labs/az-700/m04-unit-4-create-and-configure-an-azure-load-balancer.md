---
title: "M04 - Unit 4 Create and configure an Azure load balancer"
description: "In this exercise, you will create an internal load balancer for the fictional Contoso Ltd organization. Load balancing is a process in which you distribute incoming traffic eq…"
track: "az-700"
trackLabel: "AZ-700 · Azure Network Engineer"
module: "Module 04 - Load balancing non-HTTP(S) traffic in Azure"
order: 8
estimatedTime: "60 minutes (includes ~45 minutes deployment waiting time)"
difficulty: "Intermediate"
license: "MIT"
attribution: "Adapted from MicrosoftLearning AZ-700-Designing-and-Implementing-Microsoft-Azure-Networking-Solutions (MIT License, Copyright © 2019 Sidney Andrews)."
files:
  - name: "azuredeploy.json"
    href: "/lab-files/az-700/M04/azuredeploy.json"
  - name: "azuredeploy.parameters.json"
    href: "/lab-files/az-700/M04/azuredeploy.parameters.json"
  - name: "azuredeploy.parameters.vm1.json"
    href: "/lab-files/az-700/M04/azuredeploy.parameters.vm1.json"
  - name: "azuredeploy.parameters.vm2.json"
    href: "/lab-files/az-700/M04/azuredeploy.parameters.vm2.json"
  - name: "azuredeploy.parameters.vm3.json"
    href: "/lab-files/az-700/M04/azuredeploy.parameters.vm3.json"
  - name: "delete-instruction.md"
    href: "/lab-files/az-700/M04/delete-instruction.md"
  - name: "deployvms.ps1"
    href: "/lab-files/az-700/M04/deployvms.ps1"
  - name: "install-iis.ps1"
    href: "/lab-files/az-700/M04/install-iis.ps1"
  - name: "readme.md"
    href: "/lab-files/az-700/M04/readme.md"
---

# M04-Unit 4 Create and configure an Azure load balancer

In this exercise, you will create an internal load balancer for the fictional Contoso Ltd organization.

   >**Note**: An **[interactive lab simulation](https://mslabs.cloudguides.com/guides/AZ-700%20Lab%20Simulation%20-%20Create%20and%20configure%20an%20Azure%20load%20balancer)** is available that allows you to click through this lab at your own pace. You may find slight differences between the interactive simulation and the hosted lab, but the core concepts and ideas being demonstrated are the same.

### Estimated time: 60 minutes (includes ~45 minutes deployment waiting time)
Load balancing is a process in which you distribute incoming traffic equitably across multiple computers. A pool of computers that have lower levels of resources often responds to traffic more effectively than a single server with higher performance. The aim of load balancing is to optimize the use of your resources, while maximizing throughput and minimizing the time it takes for a response. Load balancing can also improve availability by sharing a workload across redundant group of backend computing resources.

Azure Load Balancer is a high-performance, ultra-low-latency Layer 4 load-balancing service (inbound and outbound) for all UDP and TCP protocols, that distributes incoming traffic among healthy virtual machine instances. Load balancers uses a hash-based distribution algorithm. By default, it uses a 5-tuple (source IP, source port, destination IP, destination port, protocol type) hash to map traffic to available servers. Load balancers can either be internet-facing where it is accessible via public IP addresses, or internal where it is only accessible from a virtual network. Azure load balancers also support Network Address Translation (NAT) to route traffic between public and private IP addresses. Its built to handle millions of requests per second while ensuring your solution is highly available. Azure Load Balancer is zone-redundant, ensuring high availability across availability zones.  Azure Load Balancer distributes inbound traffic across a set of VMs in a back-end pool. The back-end pool can be made up of Azure infrastructure as a service (IaaS) VMs or instances in a Virtual Machine Scale Set. Azure Load Balancer is an Azure service that allows you to evenly distribute incoming network traffic across a group of Azure VMs, or across instances in a Virtual Machine Scale Set. Load Balancer delivers high availability and network performance in the following ways:
* Load-balancing rules determine how traffic is distributed to instances that comprise the back-end pool
* Health probes ensure the resources in the back end are healthy and that traffic isn't directed to unhealthy back-end instances.

The steps to create an internal load balancer, are very similar to those you have already learned about in this module, to create a public load balancer. The key difference is that with a public load balancer the front end is accessed via a public IP address, and you test connectivity from a host which is located outside your virtual network; whereas, with an internal load balancer, the front end is a private IP address inside your virtual network, and you test connectivity from a host inside the same network.

![internal standard loadbalancer diagram](/lab-media/az-700/4-exercise-create-configure-azure-load-balancer.png)

In this exercise, you will:

+ Task 1: Create the virtual network
+ Task 2: Create backend servers
+ Task 3: Create the load balancer
+ Task 4: Create load balancer resources
+ Task 5: Test the load balancer

## Task 1: Create the virtual network

In this section, you will create a virtual network and a subnet.

1. Log in to the Azure portal.

2. On the Azure portal home page, navigate to the Global Search bar and search **Virtual Networks** and select virtual networks under services.  ![Azure portal home page Global Search bar results for virtual network.](/lab-media/az-700/global-search-bar.PNG)

3. Select **Create** on the Virtual networks page.  ![Create a virtual network wizard.](/lab-media/az-700/create-virtual-network.png)

4. On the **Basics** tab, use the information in the table below to create the virtual network.

   | **Setting**    | **Value**                                  |
   | -------------- | ------------------------------------------ |
   | Subscription   | Select your subscription                   |
   | Resource group | Select **Create  new**  Name: **AzureLoadBalancer(s)** |
   | Name           | **Alaska_VNET**                             |
   | Region         | **(US) East US**                           |

5. Select **Next : IP Addresses**.

6. On the **IP Addresses** tab, in the **IPv4 address space** box, remove the default and enter **10.1.0.0/16**.

7. On the **IP Addresses** tab, select **+ Add subnet**.

8. In the **Add subnet** pane, provide a subnet name of **BackendSubnet**, and a subnet address range of **10.1.0.0/24**.

9. Select **Add**.

10. Select **Add subnet**, provide a subnet name of **FrontEndSubnet**, and a subnet address range of **10.1.2.0/24**. Select **Add**

11. Select **Next : Security**.

12. Under **BastionHost** select **Enable**, then enter the information from the table below.
    | **Setting**                       | **Value**                                     |
    | --------------------------------- | --------------------------------------------- |
    | Bastion name                      | **myBastionHost**                             |
    | AzureBastionSubnet address  space | **10.1.1.0/26**                               |
    | Public IP address                 | Select **Create  new**  Name: **myBastionIP** |
A Bastion Host subnet is created to securely manage virtual machines (VMs) in your Azure virtual network without exposing them directly to the public internet.

Why Create a Bastion Host Subnet In this lab? you’ll deploy backend servers and a load balancer. The Bastion Host subnet allows you to Remotely access VMs deployed in the BackendSubnet for configuration and troubleshooting, even though they don’t have public IPs.
and to test connectivity and load balancer behavior from a secure, internal point in the network. Without a Bastion Host, you’d have to expose your VMs to the internet, which is not recommended for production or secure environments. The Bastion Host provides a secure, browser-based way to connect to your VMs directly from the Azure portal.

13. Select **Review + create**.

14. Select **Create**.

## Task 2: Create backend servers

In this section, we will create three VMs, that will be in the same availability set, for the backend pool of the load balancer, add the VMs to the backend pool, and then install IIS on the three VMs to test the load balancer.

1. In the Azure portal, select the Cloud Shell icon (top right). If necessary, configure the shell.  
    + Select **PowerShell**.
    + Select **No Storage Account required** and your **Subscription**, then select **Apply**.
    + Wait for the terminal to create and a prompt to be displayed. 

2. On the toolbar of the Cloud Shell pane, select the **Upload/Download files** icon, in the drop-down menu, select **Upload** and upload the following files azuredeploy.json, and azuredeploy.parameters.json into the Cloud Shell home directory one by one.

3. Deploy the following ARM templates to create the VMs needed for this exercise:

   >**Note**: You will be prompted to provide an Admin password.

   ```powershell
   
   
   New-AzResourceGroupDeployment -ResourceGroupName $RGName -TemplateFile azuredeploy.json -TemplateParameterFile azuredeploy.parameters.json
   ```

It may take 5-10 min to create these three VMs. You do not have to wait until this job completes, you can continue with the next task already.

## Task 3: Create the load balancer

This section introduces the creation of an internal Standard SKU load balancer in Azure. The choice to use the Standard SKU, rather than the Basic SKU, is intentional and based on requirements for later exercises. The Standard SKU load balancer offers advanced features, improved security, and broader compatibility compared to the Basic SKU. For example, it supports availability zones, better integration with network security groups, and higher scalability. By starting with the Standard SKU, you ensure that your environment will be compatible with more advanced scenarios and configurations that may be covered in subsequent parts of the lab or course.


1. On the Azure portal home page, select **Create a resource**.

2. On the search box at the top of the page, enter **Load Balancer**, then press **Enter** (**Note:** do not select one from the list).

3. On the results page, locate and select **Load Balancer** (the one that says 'Microsoft' and 'Azure Service' under the name).

4. Select **Create**.

5. On the **Basics** tab, use the information in the table below to create the load balancer.

   | **Setting**           | **Value**                |
   | --------------------- | ------------------------ |
   | Subscription          | Select your subscription |
   | Resource group        | **AzureLoadBalancer(s)**             |
   | Name                  | **myIntLoadBalancer**    |
   | Region                | **(US) East US**         |
   | SKU                   | **Standard**             |
   | Type                  | **Internal**             |
   | Tier                  | **Regional**             |

6. Select **Next: Frontend IP configurations**.
   
7. Select Add a frontend IP

8. On the **Add frontend IP address** blade, enter the information from the table below and select **Add**.

   | **Setting**     | **Value**                |
   | --------------- | ------------------------ |
   | Name            | **LoadBalancerFrontEnd** |
   | Virtual network | **Alaska_VNET**           |
   | Subnet          | **myFrontEndSubnet**     |
   | Assignment      | **Dynamic**              |
 The front-end IP address is the address clients(by client i meant the TestVM or BastionHosts) use to connect to your web application. A front-end IP address can be either a public or a private IP address. Azure load balancers can have multiple front-end IPs. The selection of a public or a private IP address determines which type of load balancer to create Public IP address: A public load balancer or Private IP address: An internal load balancer.
9. Select **Review + create**.

10. Select **Create**.

## Task 4: Create load balancer resources

In this section, you will configure load balancer settings for a backend address pool, then create a health probe and a load balancer rule.

### Create a backend pool and add VMs to the backend pool
The back-end pool is a group of VMs or instances in a Virtual Machine Scale Set that is tied to the load balancer. It ensures that incoming requests are distributed efficiently among the VMs in the pool. The Load Balancer also implements automatic reconfiguration to redistribute traffic when the number of instances in the backend pool changes due to scaling operations.
The backend address pool contains the dynamically assigned IP addresses of the virtual NICs of the VMs in the BackEndSubnet that will be connected to the load balancer.

1. On the Azure portal home page, select **All resources**, then select on **myIntLoadBalancer** from the resources list.

2. Under **Settings**, select **Backend pools**, and then select **Add**.

3. On the **Add backend pool** page, enter the information from the table below.

   | **Setting**     | **Value**            |
   | --------------- | -------------------- |
   | Name            | **myBackendPool**    |
   | Virtual network | **Alaska_VNET**       |

4. Under **Virtual machines**, select **Add**.

5. Select the checkboxes for all 3 VMs (**myVM1**, **myVM2**), then select **Add**.

6. Select **Save**.
  

### Create a health probe
 A health probe is used to determine the health status of the instances in the back-end pool. This health probe determines if an instance is healthy and can receive traffic. You can define the unhealthy threshold for your health probes. When a probe fails to respond, the load balancer stops sending new connections to the unhealthy instances. A probe failure doesn't affect existing connections. The connection continues until: The application ends the flow, Idle timeout occurs, The VM shuts down. Load Balancer allows you to configure different health probe types for endpoints: TCP, HTTP, and HTTPS.
The load balancer monitors the status of your app with a health probe. The health probe adds or removes VMs from the load balancer based on their response to health checks. Here you will create a health probe to monitor the health of the VMs.

1. Under **Settings**, select **Health probes**, then select **Add**.

2. On the **Add health probe** page, enter the information from the table below.

   | **Setting**         | **Value**         |
   | ------------------- | ----------------- |
   | Name                | **myHealthProbe** |
   | Protocol            | **HTTP**          |
   | Port                | **80**            |
   | Path                | **/**             |
   | Interval            | **15**            |

3. Select **Add**.
 

### Create a load balancer rule
A load balancer rule defines how traffic is distributed to the back-end pool of VMS. The rule maps a given front-end IP and port combination to a set of back-end IP addresses and port combination. Traffic is managed using a 5-tuple/3-tuple/2-tuple hash made from the following elements: Source IP: Source port: Destination IP: Destination port: Protocol type(TCP or UDP): Load Balancer allows you to load balance services on multiple ports, multiple IP addresses, or both. You can configure different load balancing rules for each front-end IP. Multiple front-end configurations are only supported with IaaS VMs.You define the frontend IP configuration for the incoming traffic and the backend IP pool to receive the traffic. The source and destination port are defined in the rule. Here you will create a load balancer rule.

1. Under **Settings**, select **Load balancing rules**, then select **Add**.

1. On the **Add load balancing rule** page, enter the information from the table below.

   | **Setting**            | **Value**                |
   | ---------------------- | ------------------------ |
   | Name                   | **myHTTPRule**           |
   | IP Version             | **IPv4**                 |
   | Frontend IP address    | **LoadBalancerFrontEnd** |
   | Backend pool           | **myBackendPool**        |
   | Protocol               | **TCP**                  |
   | Port                   | **80**                   |
   | Backend port           | **80**                   |
   | Health probe           | **myHealthProbe**        |
   | Session persistence    | **None**                 |
   | Idle timeout (minutes) | **15**                   |
   | Floating IP            | **Disabled**             |


## Task 5: Test the load balancer

In this section, you will create a test VM, and then test the load balancer.

### Create test VM

1. On the Azure portal home page, select **Create a resource**, then **virtual**, then select **Virtual machine** (if this resource type is not listed on the page, use the search box at the top of the page to search for it and select it).

1. On the **Create a virtual machine** page, on the **Basics** tab, use the information in the table below to create the first VM.

   | **Setting**          | **Value**                                    |
   | -------------------- | -------------------------------------------- |
   | Subscription         | Select your subscription                     |
   | Resource group       | **AzureLoadBalancer(s)**                                 |
   | Virtual machine name | **myTestVM**                                 |
   | Region               | **(US) East US**                             |
   | Availability options | **No infrastructure redundancy required**    |
   | Image                | **Windows Server 2025 Datacenter - Gen 2**   |
   | Size                 | **Standard_DS2_v3 - 2 vcpu, 8 GiB memory**   |
   | Username             | **TestUser**                                 |
   | Password             | **Provide a secure password**                |
   | Confirm password     | **Provide a secure password**                |

1. Select **Next : Disks**, then select **Next : Networking**.

1. On the **Networking** tab, use the information in the table below to configure networking settings.

   | **Setting**                                                  | **Value**                     |
   | ------------------------------------------------------------ | ----------------------------- |
   | Virtual network                                              | **Alaska_VNET**                |
   | Subnet                                                       | **myBackendSubnet**           |
   | Public IP                                                    | Change to **None**            |
   | NIC network security group                                   | **Advanced**                  |
   | Configure network security group                             | Select the existing **myNSG** |
   | Load balancing options                                       | **None**                      |

   > **Note:** If you are unable to deploy additional VMs due to quota limits or subscription restrictions, you can still test the load balancer by using one of the existing backend VMs. Connect to one of the backend VMs (e.g., **myVM1**) using Bastion or RDP, open a web browser, and access the internal load balancer's private IP address. This will allow you to verify that the load balancer is distributing traffic among the backend pool VMs. Alternatively, you can use tools like PowerShell or `curl` from within any VM in the same virtual network to test connectivity to the load balancer's frontend IP.

### Alternative ways to test the load balancer

If you are unable to deploy the test VM or prefer a different approach, you can test the internal load balancer using any VM within the same virtual network. Here are some alternative methods:

1. **Connect to an existing backend VM** (such as **myVM1**, **myVM2**, or **myVM3**) using Bastion or RDP.
2. Open a web browser on the VM and enter the internal load balancer's private IP address in the address bar. You should see the IIS default web page, confirming connectivity.
3. Alternatively, use PowerShell or Command Prompt on the VM to run the following command, replacing `<ILB_Private_IP>` with your load balancer's private IP address:

   ```powershell
   Invoke-WebRequest -Uri http://<ILB_Private_IP>
   ```

   Or, if using a Linux VM, use `curl`:

   ```bash
   curl http://<ILB_Private_IP>
   ```

4. Refresh the browser or repeat the command multiple times to observe responses from different backend VMs, demonstrating load balancing.

> **Note:** Ensure that network security group (NSG) rules allow HTTP traffic between VMs in the virtual network.

## Clean up resources

   >**Note**: Remember to remove any newly created Azure resources that you no longer use. Removing unused resources ensures you will not see unexpected charges.

1. On the Azure portal, open the **PowerShell** session within the **Cloud Shell** pane.

1. Delete all resource groups you created throughout the labs of this module by running the following command:

   ```powershell
   Remove-AzResourceGroup -Name 'IntLB-RG' -Force -AsJob
   ```

   >**Note**: The command executes asynchronously (as determined by the -AsJob parameter), so while you will be able to run another PowerShell command immediately afterwards within the same PowerShell session, it will take a few minutes before the resource groups are actually removed.


+ How are the Azure public and private load balancers different? 
Azure public and private load balancers differ primarily in how they expose services and the types of traffic they handle.

A public load balancer provides a frontend with a public IP address, making applications or services accessible from the internet. It distributes incoming internet traffic to backend resources, such as virtual machines, within an Azure virtual network. Public load balancers are commonly used for scenarios where external clients need to access web applications, APIs, or other services hosted in Azure. For example, a company hosting a public-facing website on Azure would use a public load balancer to distribute HTTP/HTTPS requests from users around the world to multiple web servers for high availability and scalability.

A private load balancer, on the other hand, uses an internal (private) IP address as its frontend. It is only accessible within the Azure virtual network or through connected networks (such as via VPN or ExpressRoute). Private load balancers are ideal for distributing traffic between internal services that should not be exposed to the internet. For instance, an organization might use a private load balancer to balance requests between application servers and database servers within a secure, isolated environment, ensuring that only internal systems can communicate with these resources.

In summary, use a public load balancer for internet-facing workloads and a private load balancer for internal-only traffic within your Azure environment.

+ Explain the several elements that work together to ensure an application's high availability and performance?
Load Balancer has several elements that work together to ensure an application's high availability and performance:
* Front-end IP  -> The front-end IP address is the address clients use to connect to your web application. A front-end IP address can be either a public or a private IP address. Azure load balancers can have multiple front-end IPs. The selection of a public or a private IP address determines which type of load balancer to create Public IP address: A public load balancer or Private IP address: An internal load balancer.
* Load balancer rules -> A load balancer rule defines how traffic is distributed to the back-end pool. The rule maps a given front-end IP and port combination to a set of back-end IP addresses and port combination. Traffic is managed using a five-tuple hash made from the following elements: Source IP: Source port: Destination IP: Destination port: Protocol type(TCP or UDP): Load Balancer allows you to load balance services on multiple ports, multiple IP addresses, or both. You can configure different load balancing rules for each front-end IP. Multiple front-end configurations are only supported with IaaS VMs.
* Back-end pool -> The back-end pool is a group of VMs or instances in a Virtual Machine Scale Set that responds to the incoming request. To scale cost-effectively to meet high volumes of incoming traffic, computing guidelines generally recommend adding more instances to the back-end pool. Load Balancer implements automatic reconfiguration to redistribute load across the altered number of instances when you scale instances up or down.
* Health probes -> A health probe is used to determine the health status of the instances in the back-end pool. This health probe determines if an instance is healthy and can receive traffic. You can define the unhealthy threshold for your health probes. When a probe fails to respond, the load balancer stops sending new connections to the unhealthy instances. A probe failure doesn't affect existing connections. The connection continues until: The application ends the flow, Idle timeout occurs, The VM shuts down. Load Balancer allows you to configure different health probe types for endpoints: TCP, HTTP, and HTTPS.
* Session persistence specifies how traffic from a client should be handled, which ensures that clients only communicate with a single VM during a session. Session persistence is also known as session affinity, source IP affinity, or client IP affinity. Ensures that the same pool node always handles traffic for a client. When you use session persistence, connections from the same client go to the same back-end instance within the back-end pool. You can configure one of the following session persistence options:
    * None (default): The default behavior (None) is that any healthy VM can handle successive requests from a client.
    * Client IP (2-tuple)(source IP and destination IP): Specifies that the same back-end instance can handle successive requests from the same client IP address.
    * Client IP and protocol (3-tuple)(source IP, destination IP, and protocol type): Specifies that the same back-end instance can handle successive requests from the same client IP address and protocol combination.
* High availability ports ->  A load balancer rule configured with protocol - all(UDP&TCP) and port - 0 is called a high availability (HA) port rule. This rule enables a single rule to load balance all TCP and UDP flows that arrive on all ports of an internal standard load balancer. HA ports load-balancing rules help you with critical scenarios, such as high availability and scale for network virtual appliances (NVAs) inside virtual networks. The feature can help when a large number of ports must be load balanced.
* Inbound NAT rules -> You can use load balancing rules in combination with Network Address Translation (NAT) rules.
* Outbound rules -> An outbound rule configures Source Network Address Translation (SNAT) for all VMs or instances identified by the back-end pool. This rule enables instances in the back end to communicate (outbound) to the internet or other public endpoints.


+ How does the Azure load balancer decide to process incoming requests? The Azure load balancer decides how to process incoming requests based on its configured load-balancing rules and health probes. When a request arrives at the load balancer’s frontend, it uses the load-balancing rule to map the incoming traffic (such as a specific port and protocol) to a backend pool of virtual machines or instances.

The load balancer then distributes the traffic using a hash-based algorithm that considers factors like the source IP, destination IP, source port, destination port, and protocol type. This ensures that requests from the same client are consistently routed to the same backend instance, providing session persistence if needed.

Additionally, Azure load balancer uses health probes to monitor the status of backend instances. If a backend instance fails the health probe, the load balancer stops sending new requests to that instance until it becomes healthy again. This combination of rules, algorithms, and health checks ensures efficient and reliable distribution of incoming requests.


## Learn more with self-paced training
+ [Introduction to Azure Load Balancer](https://learn.microsoft.com/training/modules/intro-to-azure-load-balancer/). This module explains what Azure Load Balancer does, how it works, and when you should choose to use Load Balancer as a solution to meet your organization's needs.
+ [Troubleshoot inbound network connectivity for Azure Load Balancer](https://learn.microsoft.com/en-us/training/modules/troubleshoot-inbound-connectivity-azure-load-balancer/). In this module, you identify and troubleshoot common Azure Load Balancer inbound connectivity issues.

## Key takeaways

Congratulations on completing the lab. Here are the main takeaways for this lab. 
+ Load balancing refers to efficiently distributing incoming network traffic across a group of backend servers or resources.
+ Azure Load Balancer distributes inbound flows from the load balancer's frontend to backend pool instances. These flows are distributed according to configured load-balancing rules and health probes. The backend pool instances can be Azure virtual machines (VMs) or virtual machine scale sets.
+ Azure offers both public and private load balancers. Public Load Balancers are ideal for internet-facing applications, outbound connections, and web applications. Private load balancers are better for internal applications, backend services, and hybrid scenarios.
