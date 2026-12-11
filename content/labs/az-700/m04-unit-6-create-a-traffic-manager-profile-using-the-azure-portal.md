---
title: "M04 - Unit 6 Create a Traffic Manager profile using the Azure portal"
description: "In this exercise, you will create a Traffic Manager profile to deliver high availability for the fictional Contoso Ltd organization's web application. You will create two inst…"
track: "az-700"
trackLabel: "AZ-700 · Azure Network Engineer"
module: "Module 04 - Load balancing non-HTTP(S) traffic in Azure"
order: 9
estimatedTime: "35 minutes"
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

# M04-Unit 6 Create a Traffic Manager profile using the Azure portal

## Exercise scenario

In this exercise, you will create a Traffic Manager profile to deliver high availability for the fictional Contoso Ltd organization's web application.

   >**Note**: An **[interactive lab simulation](https://mslabs.cloudguides.com/guides/AZ-700%20Lab%20Simulation%20-%20Create%20a%20Traffic%20Manager%20profile%20using%20the%20Azure%20portal)** is available that allows you to click through this lab at your own pace. You may find slight differences between the interactive simulation and the hosted lab, but the core concepts and ideas being demonstrated are the same.

### Estimated time: 35 minutes

You will create two instances of a web application deployed in two different regions (East US and West Europe). The East US region will act as a primary endpoint for Traffic Manager, and the West Europe region will act as a failover endpoint.

You will then create a Traffic Manager profile based on endpoint priority. This profile will direct user traffic to the primary site running the web application. Traffic Manager will continuously monitor the web application, and if the primary site in East US is unavailable, it will provide automatic failover to the backup site in West Europe.

The diagram below approximately illustrates the environment you will be deploying in this exercise.

​ ![Picture 14](/lab-media/az-700/exercise-traffic-manager-environment-diagram.png)

 In this exercise, you will:

+ Task 1: Create the web apps
+ Task 2: Create a Traffic Manager profile
+ Task 3: Add Traffic Manager endpoints
+ Task 4: Test the Traffic Manager profile

## Task 1: Create the web apps

In this section, you will create two instances of a web application deployed in the two different Azure regions.

1. Visit the Azure portal on the home page, select **Create a resource**, then select **Web App** (if this resource type is not listed on the page, use the search box at the top of the page to search for it and select it).

2. On the **Create Web App** page, on the **Basics** tab, use the information in the table below to create the first web application.

   | **Setting**      | **Value**                                                    |
   | ---------------- | ------------------------------------------------------------ |
   | Subscription     | Select your subscription                                     |
   | Resource group   | Select **Create  new**  Name: WebAppTestServerUS_group****             |
   | Name             | **WebAppTestServerUS** (where xx are your initials to make the name unique) |
   | Publish          | **Code**                                                     |
   | Runtime stack    | **ASP.NET v4.8**                                             |
   | Operating system | **Windows**                                                  |
   | Region           | **Canada Central*                                                  |
   | Windows Plan     | Select **Create  new**  Name: **AppServicePlanEastUS** |
   | Pricing Plan     | **Free, Shared Infrastructure 1GB memory**               |

3. Go to **Monitoring** tab.

4. On the **Monitoring** tab, select the **No** option for **Enable Application Insights**.

5. Select **Review + create**.


A. Select **Create**. When the Web App successfully deploys, it creates a default web site.

B. Repeat steps 1-6 above to create a second web app. Use the same settings as before except for the information in the table below.

   | **Setting**    | **Value**                                                    |
   | -------------- | ------------------------------------------------------------ |
   | Resource group | Select **Create  new**  Name: **Web-App-Failover-services**             |
   | Name           | **WebAppTestServerEurope** (where xx are your initials to make the name unique)  |
   | Region         | **WestEurope*                                              |
   | Windows Plan   | Select **Create  new**  Name: **AppServicePlanWestEurope** |

6. On the Azure home page, select **All services**, in the left navigation menu, select **Web**, and then select **App Services**.

7. You should see the two new web apps listed.



## Task 2: Create a Traffic Manager profile

Next we will be creating a Traffic Manager profile that directs user traffic based on endpoint priority.

1. On the Azure portal home page, select **Create a resource**.

2. In the search box at the top of the page, enter **Traffic Manager profile**, and then select it from the pop-up list.

3. Select **Create**.

4. On the **Create Traffic Manager profile** page, use the information in the table below to create the Traffic Manager profile.

   | **Setting**             | **Value**                |
   | ----------------------- | ------------------------ |
   | Name                    | **WebApp-TMProfile** (where xx are your initials to make the name unique) |
   | Routing method          | **Priority**             |
   | Subscription            | Select your subscription |
   | Resource group          | **WebAppTestServerUS_group**       |
   | Resource group location | **Canada Central**              |

1. Select **Create**.

## Task 3: Add Traffic Manager endpoints

In this section, you will add the website in the East US as the primary endpoint to route all the user traffic. You will then add the website in West Europe as a failover endpoint. If the primary endpoint becomes unavailable, then traffic will automatically be routed to the failover endpoint.

1. On the Azure portal home page, select **All resources**, then select on **Contoso-TMProfile** in the resources list.

2. Under **Settings**, select **Endpoints**, and then select **Add**.

   ![Picture 21](/lab-media/az-700/create-tmendpoints-1.png)

3. On the **Add endpoint** page, enter the information from the table below.

   | **Setting**          | **Value**                         |
   | -------------------- | --------------------------------- |
   | Type                 | **Azure endpoint**                |
   | Name                 | **myPrimaryEndpoint**             |
   | Target resource type | **App Service**                   |
   | Target resource      | **ContosoWebAppEastUS (East US)** |
   | Priority             | **1**                             |

4. Select **Add**.

5. Repeat steps 2-4 above to create the failover endpoint. Use the same settings as before except for the information in the table below.

   | **Setting**     | **Value**                                 |
   | --------------- | ----------------------------------------- |
   | Name            | **myFailoverEndpoint**                    |
   | Target resource | **ContosoWebAppWestEurope (West Europe)** |
   | Priority        | **2**                                     |

6. Setting a priority of 2 means that traffic will route to this failover endpoint if the configured primary endpoint becomes unhealthy.

7. Under **Settings**, select **Configuration**, and then update the Endpoint monitor settings **Protocol** to HTTPS and **Port** to 443 and select **Save**.

8. The two new endpoints are displayed in the Traffic Manager profile. Notice that after a few minutes the **Monitoring status** should change to **Online**.



## Task 4: Test the Traffic Manager profile

In this section, you will check the DNS name of your Traffic Manager profile, and then you will configure the primary endpoint so that it is unavailable. You will then verify that the web app is still available, to test that the Traffic Manager profile is successfully sending traffic to the failover endpoint.

1. On the **Contoso-TMProfile** page, select **Overview**.

2. On the **Overview** screen, copy the **DNS name** entry to the clipboard (or take note of it somewhere).

   ![Picture 23](/lab-media/az-700/check-dnsname-1.png)

3. Open a web browser tab, and paste (or enter) the **DNS name** entry (webapp-tmprofile.trafficmanager.net) into the address bar, and press Enter.
4. The web app's default web site should be displayed. If you get **404 Web Site not found** message, **Disable profile** from **Contoso-TMProfilexx** Traffic Manager profile overview page and **Enable profile**. Then refresh the webpage.

   ![Picture 24](/lab-media/az-700/tm-webapp-test-1a.png)

5. Currently all traffic is being sent to the primary endpoint as you set its **Priority** to **1**.

6. To test the failover endpoint is working properly, you need to disable the primary site.

7. On the **Contoso-TMProfile** page, on the overview screen, select **myPrimaryEndpoint**.

8. On the **myPrimaryEndpoint** page, under **Status**, select **Disabled**, and then select **Save**.

   ![Picture 25](/lab-media/az-700/disable-primary-endpoint-1.png)

9. Close the **myPrimaryEndpoint** page (select the **X** in the top right corner of the page).

10. On the **Contoso-TMProfile** page, the **Monitor status** for **myPrimaryEndpoint** should now be **Disabled**.

11. Open a new web browser session, and paste (or enter) the **DNS name** entry (contoso-tmprofile.trafficmanager.net) into the address bar, and press Enter.

12. Verify that the web app is still responding. As the primary endpoint was not available, the traffic was instead routed to the failover endpoint to allow the web site to still function.

## Clean up resources

   >**Note**: Remember to remove any newly created Azure resources that you no longer use. Removing unused resources ensures you will not see unexpected charges.

1. On the Azure portal, open the **PowerShell** session within the **Cloud Shell** pane.

1. Delete all resource groups you created throughout the labs of this module by running the following command:

   ```powershell

   Remove-AzResourceGroup -Name 'Contoso-RG-TM1' -Force -AsJob
   Remove-AzResourceGroup -Name 'Contoso-RG-TM2' -Force -AsJob

   ```

   >**Note**: The command executes asynchronously (as determined by the -AsJob parameter), so while you will be able to run another PowerShell command immediately afterwards within the same PowerShell session, it will take a few minutes before the resource groups are actually removed.

## Extend your learning with Copilot

Copilot can assist you in learning how to use the Azure scripting tools. Copilot can also assist in areas not covered in the lab or where you need more information. Open an Edge browser and choose Copilot (top right) or navigate to *copilot.microsoft.com*. Take a few minutes to try these prompts.
+ What are the high level steps for configuring Azure Traffic Manager?
+ Compare and contrast when to use Azure Load Balancer and Azure Traffic Manager.
+ Explain the Traffic Manager routing profiles and when they should be used.

## Learn more with self-paced training

+ [Enhance your service availability and data locality by using Azure Traffic Manager](https://learn.microsoft.com/training/modules/distribute-load-with-traffic-manager/). In this module, you learn how to use Traffic Manager to dynamically distribute network traffic.
+ [Load balance non-HTTP(S) traffic in Azure](https://learn.microsoft.com/training/modules/load-balancing-non-https-traffic-azure/). In this module, you learn about Azure Traffic Manager and implementing routing methods. 

## Key takeaways

Congratulations on completing the lab. Here are the main takeaways for this lab. 
+ Azure Traffic Manager is a DNS-based traffic load balancer. This service allows you to distribute traffic to your public facing applications across the global Azure regions.
+ Traffic Manager has six traffic-routing methods that allow you to control how Traffic Manager chooses which endpoint should receive traffic from each end user. How many can you name?
+ You can nest Traffic Manager profiles to combine the benefits of more than one traffic-routing method. Nested profiles allow you to override the default Traffic Manager behavior to support larger and more complex application deployments.
