---
title: "M03 - Unit 5 Provision an ExpressRoute circuit"
description: "In this exercise, you will create an ExpressRoute circuit using the Azure portal and the Azure Resource Manager deployment model. In this exercise, you will: + Task 1: Create …"
track: "az-700"
trackLabel: "AZ-700 · Azure Network Engineer"
module: "Module 03 - Design and implement Azure ExpressRoute"
order: 7
estimatedTime: "15 minutes"
difficulty: "Intermediate"
license: "MIT"
attribution: "Adapted from MicrosoftLearning AZ-700-Designing-and-Implementing-Microsoft-Azure-Networking-Solutions (MIT License, Copyright © 2019 Sidney Andrews)."
---

# M03-Unit 5 Provision an ExpressRoute circuit

## Exercise scenario

In this exercise, you will create an ExpressRoute circuit using the Azure portal and the Azure Resource Manager deployment model.

   >**Note**: An **[interactive lab simulation](https://mslabs.cloudguides.com/guides/AZ-700%20Lab%20Simulation%20-%20Provision%20an%20ExpressRoute%20circuit)** is available that allows you to click through this lab at your own pace. You may find slight differences between the interactive simulation and the hosted lab, but the core concepts and ideas being demonstrated are the same.

### Estimated time: 15 minutes

![Diagram ExpressRoute circuit layout for exercise](/lab-media/az-700/5-exercise-provision-expressroute-circuit.png)

In this exercise, you will:

+ Task 1: Create and provision an ExpressRoute circuit
+ Task 2: Retrieve your Service key
+ Task 3: Deprovisioning an ExpressRoute circuit


## Task 1: Create and provision an ExpressRoute circuit

1. From a browser, navigate to the [Azure portal](https://portal.azure.com/) and sign in with your Azure account.

   >**Important**:  Your ExpressRoute circuit is billed from the moment a service key is issued. Ensure that you perform this operation when the connectivity provider is ready to provision the circuit.

1. On the Azure portal menu, select **+ Create a resource**. Select **Networking**, and then select **ExpressRoute**, as shown in the following image. If ExpressRoute does not appear in the list, use **Search the marketplace** to search for it:

   ![Azure portal - create ExpressRoute circuit menu](/lab-media/az-700/create-expressroute-circuit-menu.png)

1. On the **Create ExpressRoute** page, provide the **Resource Group** as ExpressRouteResourceGroup. Then select **Standard Resiliency** for **Resiliency**

1. For ***Circuit Details**, make sure that you specify the correct Region (**East US 2**), Circuit Name (**TestERCircuit**), Peering location (**Seattle**), Provider (**Equinix**), Bandwidth (**50Mbps**), SKU tier (**Standard**) and data metering billing model (**Metered**).

1. Select **Review + Create**.

1. Confirm that the ExpressRoute configuration passes validation and then select **Create**.

![Azure portal - Create ExpressRoute configuration tab](/lab-media/az-700/expressroute-create-configuration2.png)

+ Port type determines if you are connecting to a service provider or directly into Microsoft's global network at a peering location.
+ Create new or import from classic determines if a new circuit is being created or if you are migrating a classic circuit to Azure Resource Manager.
+ Provider is the internet service provider who you will be requesting your service from.
+ Peering Location is the physical location where you are peering with Microsoft.

> [!Important]
>
> The Peering Location indicates the [physical location](https://docs.microsoft.com/en-us/azure/expressroute/expressroute-locations) where you are peering with Microsoft. This is not linked to "Location" property, which refers to the geography where the Azure Network Resource Provider is located. While they are not related, it is a good practice to choose a Network Resource Provider geographically close to the Peering Location of the circuit.

+ **SKU** determines whether an ExpressRoute local, ExpressRoute standard, or an ExpressRoute premium add-on is enabled. You can specify **Local** to get the local SKU, **Standard** to get the standard SKU or **Premium** for the premium add-on. You can change the SKU to enable the premium add-on.

   >**Important**:  You cannot change the SKU from Standard/Premium to Local.

+ **Billing model** determines the billing type. You can specify **Metered** for a metered data plan and **Unlimited** for an unlimited data plan. You can change the billing type from **Metered** to **Unlimited**.

> [!Important]
>
> You cannot change the type from Unlimited to Metered.

+ **Allow classic operation** will allow classic virtual networks to be link to the circuit.

## Task 2: Retrieve your Service key

1. You can view all the circuits that you created by selecting **All services &gt; Networking &gt; ExpressRoute circuits**.

   ![Azure portal - Create ExpressRoute resource menu](/lab-media/az-700/expressroute-circuit-menu.png)

1. All ExpressRoute circuits created in the subscription will appear here.

   ![Azure portal - show existing Expressroute circuits](/lab-media/az-700/expressroute-circuit-list.png)

1. The circuit page displays the properties of the circuit. The service key appears in the service key field. Your service provider will need the Service Key to complete the provisioning process. The service key is specific to your circuit. **You must send the service key to your connectivity provider for provisioning.**

   ![Azure portal - ExpressRoute Circuit properties showing service key](/lab-media/az-700/expressroute-circuit-overview.png)

1. On this page, **Provider status** gives you the current state of provisioning on the service-provider side. **Circuit status** provides you the state on the Microsoft side.

1. When you create a new ExpressRoute circuit, the circuit is in the following state:

   + Provider status: Not provisioned
   + Circuit status: Enabled

   + The circuit changes to the following state when the connectivity provider is currently enabling it for you:
     + Provider status: Provisioning
     + Circuit status: Enabled
   + To use the ExpressRoute circuit, it must be in the following state:
     + Provider status: Provisioned
     + Circuit status: Enabled
   + You should periodically check the provisioning status and the state of the circuit status.

![Azure portal - ExpressRoute circuit properties showing status is now provisioned](/lab-media/az-700/provisioned.png)

Congratulations! You have created an ExpressRoute circuit and located the Service key, which you would need to complete the provisioning of the circuit.

## Task 3: Deprovisioning an ExpressRoute circuit

If the ExpressRoute circuit service provider provisioning state is **Provisioning** or **Provisioned,** you must work with your service provider to deprovision the circuit on their side. Microsoft can continue to reserve resources and bill you until the service provider completes deprovisioning the circuit and notifies us.

   >**Note**: You must unlink all virtual networks from the ExpressRoute circuit before deprovisioning. If this operation fails, check whether any virtual networks are linked to the circuit. If the service provider has deprovisioned the circuit (the service provider provisioning state is set to Not provisioned), you can delete the circuit. This stops billing for the circuit.

## Clean up resources

You can delete your ExpressRoute circuit by selecting the **Delete** icon. Ensure the provider status is Not provisioned before proceeding.

![Azure portal - delete an ExpressRoute circuit](/lab-media/az-700/expressroute-circuit-delete.png)

   >**Note**: Remember to remove any newly created Azure resources that you no longer use. Removing unused resources ensures you will not see unexpected charges.

1. On the Azure portal, open the **PowerShell** session within the **Cloud Shell** pane.

1. Delete all resource groups you created throughout the labs of this module by running the following command:

   ```powershell
   Remove-AzResourceGroup -Name 'ContosoResourceGroup' -Force -AsJob
   Remove-AzResourceGroup -Name 'ExpressRouteResourceGroup' -Force -AsJob
   ```

   >**Note**: The command executes asynchronously (as determined by the -AsJob parameter), so while you will be able to run another PowerShell command immediately afterwards within the same PowerShell session, it will take a few minutes before the resource groups are actually removed.

## Extend your learning with Copilot

Copilot can assist you in learning how to use the Azure scripting tools. Copilot can also assist in areas not covered in the lab or where you need more information. Open an Edge browser and choose Copilot (top right) or navigate to *copilot.microsoft.com*. Take a few minutes to try these prompts.


## Learn more with self-paced training

+ [Introduction to Azure ExpressRoute](https://learn.microsoft.com/training/modules/intro-to-azure-expressroute/). In this module, you learn what Azure ExpressRoute is and the functionality it provides.
+ [Design and implement ExpressRoute](https://learn.microsoft.com/training/modules/design-implement-azure-expressroute/). In this module, you learn how to design and implement Azure ExpressRoute, ExpressRoute Global Reach, ExpressRoute FastPath.

## Key takeaways

Congratulations on completing the lab. Here are the main takeaways for this lab. 
+ Azure ExpressRoute allows an organization to connect their on-premises networks directly into the Microsoft Azure and Microsoft 365 clouds. Azure ExpressRoute uses a dedicated high-bandwidth connection provided by a Microsoft partner.
+ Microsoft guarantees a minimum of 99.95% availability for ExpressRoute dedicated connections. The connection is private and travels over a dedicated line, third parties can't intercept the traffic.
+ You can create a connection between your on-premises network and the Microsoft cloud in four different ways, CloudExchange Co-location, Point-to-point Ethernet Connection, Any-to-any (IPVPN) Connection, and ExpressRoute Direct.
+ ExpressRoute features is determined by the SKU: Local, Standard, and Premuium. 

+ How Azure ExpressRoute works
+ Prerequisites for ExpressRoute
+ ExpressRoute locations, also known as peering locations or meet-me locations, are co-location facilities where Microsoft Enterprise Edge (MSEE) devices / routers are situated. These locations serve as the entry points to Microsoft's network and are globally distributed, offering the ability to connect to Microsoft's network worldwide. You have access to Azure services across all regions within a geopolitical region if you're connecting to at least one ExpressRoute location within the geopolitical region. Connectivity across geopolitical regions isn't supported on the standard ExpressRoute SKU. You'll need to enable the ExpressRoute premium add-on to support global connectivity. 
+ What connectivity providers are available for Azure ExpressRoute?
+ ExpressRoute connectivity providers, Connectivity through Exchange providers, Connectivity through satellite operators
+ Create an ExpressRoute circuit (and peering), After the provider status is reported as Provisioned, you can configure the routing for the peerings. You can use two different peering schemes with ExpressRoute: Private Peering(Private peering allows you to connect on premises hosts with Azure IaaS and PaaS services configured to work with Azure virtual networks.) and Microsoft Peering(Microsoft peering allows you to connect over ExpressRoute with Azure SAAS/PaaS services, Microsoft 365 services, and Dynamics 365.).
+ To choose an Azure ExpressRoute peering location, list the considerations:
+ Connect a virtual network to an ExpressRoute circuit
+ What should I consider when choosing between an ExpressRoute provider model and ExpressRoute Direct?
+ Create a table that summarizes the Azure ExpressRoute SKU and their features.
+ Create a table that summarizes the Azure ExpressRoute circuit configuration details
+ Features and benefits of ExpressRoute with regards to Built-in redundancy & High availability and failover with ExpressRoute, Connectivity to Microsoft cloud services, Resiliency
+ An ExpressRoute circuit in three different resiliency types: Standard Resiliency, High Resiliency, and Maximum Resiliency.
+ Asides the primary purpose of Microsoft ExpressRoute peering? To establish private, high-bandwidth network connections between Azure datacenters and infrastructure on your premises or in a colocation environment.
+ Azure Global Reach enables direct connectivity between different geographically dispersed on-premises sites using Microsoft's global network. ExpressRoute Global Reach is designed to complement your service provider’s WAN implementation and connect your branch offices across the world. You can link ExpressRoute circuits to create a private network between your on-premises networks, In other words it's comparable to VNET-VNET peering / Virtual WAN Hub on microsoft backbone
+ Improve data path performance between networks with ExpressRoute FastPath : ExpressRoute virtual network gateway facilitates the exchange of network routes and directs network traffic. ExpressRoute FastPath enhances data path performance between your on-premises network and your virtual networks. When enabled, ExpressRoute FastPath routes network traffic directly to virtual machines, bypassing the ExpressRoute virtual network gateway. FastPath is available on all ExpressRoute circuits. ExpressRoute FastPath is useful for enterprises that need consistent and high-performance connectivity to Azure for mission-critical applications.
+ What are the most common configuration issues with Azure ExpressRoute? TroubleShoot ExpressRoute Connection Issues? A service key uniquely identifies an ExpressRoute circuit. If you need assistance from Microsoft or from an ExpressRoute partner to troubleshoot an ExpressRoute issue, provide the service key to readily identify the circuit.
+ How is Azure ExpressRoute different from Virtual WAN? Could you use the technolgies together? Provide examples.
