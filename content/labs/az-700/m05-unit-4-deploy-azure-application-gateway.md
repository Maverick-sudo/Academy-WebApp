---
title: "M05 - Unit 4 Deploy Azure Application Gateway"
description: "In this exercise, you use the Azure portal to create an application gateway. Then you test it to make sure it works correctly. Azure Application Gateway provides Application D…"
track: "az-700"
trackLabel: "AZ-700 · Azure Network Engineer"
module: "Module 05 - Load balancing HTTP(S) traffic in Azure"
order: 10
estimatedTime: "25 minutes"
difficulty: "Intermediate"
license: "MIT"
attribution: "Adapted from MicrosoftLearning AZ-700-Designing-and-Implementing-Microsoft-Azure-Networking-Solutions (MIT License, Copyright © 2019 Sidney Andrews)."
files:
  - name: "M05-Unit04-Deploy-App-Gtwy-bicep/azuredeploy.parameters.json"
    href: "/lab-files/az-700/M05/M05-Unit04-Deploy-App-Gtwy-bicep/azuredeploy.parameters.json"
  - name: "M05-Unit04-Deploy-App-Gtwy-bicep/install-iis.ps1"
    href: "/lab-files/az-700/M05/M05-Unit04-Deploy-App-Gtwy-bicep/install-iis.ps1"
  - name: "M05-Unit04-Deploy-App-Gtwy-bicep/main.bicep"
    href: "/lab-files/az-700/M05/M05-Unit04-Deploy-App-Gtwy-bicep/main.bicep"
  - name: "M05-Unit04-Deploy-App-Gtwy-bicep/readme.MD"
    href: "/lab-files/az-700/M05/M05-Unit04-Deploy-App-Gtwy-bicep/readme.MD"
  - name: "M05-Unit06-Create-Front-Door-for-a-highly-available-web-app-bicep/main.bicep"
    href: "/lab-files/az-700/M05/M05-Unit06-Create-Front-Door-for-a-highly-available-web-app-bicep/main.bicep"
  - name: "M05-Unit06-Create-Front-Door-for-a-highly-available-web-app-bicep/readme.MD"
    href: "/lab-files/az-700/M05/M05-Unit06-Create-Front-Door-for-a-highly-available-web-app-bicep/readme.MD"
  - name: "backend.json"
    href: "/lab-files/az-700/M05/backend.json"
  - name: "backend.parameters.json"
    href: "/lab-files/az-700/M05/backend.parameters.json"
  - name: "install-iis.ps1"
    href: "/lab-files/az-700/M05/install-iis.ps1"
---

# M05-Unit 4 Deploy Azure Application Gateway

## Exercise scenario

In this exercise, you use the Azure portal to create an application gateway. Then you test it to make sure it works correctly.

![Diagram of application gateway architecture.](/lab-media/az-700/4-exercise-deploy-azure-application-gateway.png)


   >**Note**: An **[interactive lab simulation](https://mslabs.cloudguides.com/guides/AZ-700%20Lab%20Simulation%20-%20Deploy%20Azure%20Application%20Gateway)** is available that allows you to click through this lab at your own pace. You may find slight differences between the interactive simulation and the hosted lab, but the core concepts and ideas being demonstrated are the same.

### Estimated time: 25 minutes
Azure Application Gateway provides Application Delivery Controller (ADC) as a service, offering various Layer 7 load-balancing capabilities. Use it to optimize web farm productivity by offloading CPU-intensive TLS/SSL termination to the Application Gateway - Also, you don’t need to install certificates and configure TLS/SSL on your servers. If you need end-to-end encryption, Application Gateway can decrypt the traffic on the gateway by using your private key, then re-encrypt again with the public key of the service running in the back-end pool. Application Gateway works within a region rather than globally. Azure Application Gateway includes the following features: Support for the HTTP, HTTPS, HTTP/2, and WebSocket protocols, A web application firewall (WAF) to protect against web application vulnerabilities, End-to-end request encryption, Autoscaling to dynamically adjust capacity as your web traffic load change, Connection draining allowing graceful removal of backend pool members during planned service updates, Session stickiness to ensure client requests in the same session are routed to the same backend server(Session stickiness is especially important with e-commerce applications where you don’t want a transaction to be disrupted because the load balancer bounces it around between back-end servers.). Application Gateway uses a round-robin process to load balance requests to the servers in each back-end pool. Load-balancing works with the OSI Layer 7 routing implemented by Application Gateway routing, which means that it load balances requests based on the routing parameters (host names and paths) used by the Application Gateway rules.
Let's review the Azure Application Gateway components.

1. Front-end IP address -> Client requests are received through a front-end IP address. You can configure the Application Gateway to have a public IP address, a private IP address, or both.
2. Listeners -> A listener is a logical entity that checks for incoming connection requests. A listener accepts a request if the protocol, port, hostname, and IP address match the listener's configuration. You must have at least one listener. A listener can be Basic or Multi-site. A Basic listener only routes a request based on the path in the URL. A Multi-site listener can also route requests using the hostname element of the URL. Listeners also handle TLS/SSL certificates for securing your application between the user and Application Gateway.
3. Request Routing rules -> A request routing rule is a key component of an application gateway because it determines how to route traffic on the listener. The rule binds the listener, the backend server pool, and the backend HTTP settings. A rule specifies how to interpret the hostname and path elements in the URL of a request and direct the request to the appropriate back-end pool. When a listener accepts a request, the request routing rule forwards the request to the backend or redirects it elsewhere. If the request is forwarded to the backend, the request routing rule defines which backend server pool to forward it to. One of the most important gateway configuration settings is the routing rules. The Azure Application Gateway has two primary methods of routing client requests: path-based and multiple sites. Path-based routing  (URL based routing) sends requests with different URL paths to different pools of back-end servers. Multiple site routing configures more than one web application on the same Application Gateway instance. In a multiple site configuration, you register multiple DNS names (CNAMEs) for the IP address of the application gateway, specifying the name of each site. Application Gateway uses separate listeners to wait for requests for each site. Each listener passes the request to a different rule, which can route the requests to servers in a different back-end pool.
4. Backend pools -> A backend pool is a collection of web servers. Backend targets can include: a fixed set of virtual machines, a virtual machine scale-set, an app hosted by Azure App Services, or a collection of on-premises servers. The backend pool receives and processes requests.
5. Health probes -> Health probes determine which servers are available for load-balancing in a backend pool. Servers are automatically added and removed from the backend pool based on their availability.
Along with path-based routing and multiple site hosting, there are a few other capabilities when routing with Application Gateway.
Redirection. 
I. Redirection can be used to another site, or from HTTP to HTTPS. For example, redirecting HTTP requests to a secure HTTPS shopping site.
II. Rewrite HTTP headers, HTTP headers allow the client and server to pass additional information with the request or the response.
III. Custom error pages. Application Gateway allows you to create custom error pages instead of displaying default error pages. You can use your own branding and layout using a custom error page.
IV. A Routing rule also has an associated set of HTTP settings. These HTTP settings indicate whether (and how) traffic is encrypted between Application Gateway and the back-end servers. Other configuration information includes V. Protocol, VI. Session stickiness, VII. Connection draining, VIII. Request timeout period
Application Gateway provides native support for the WebSocket and HTTP/2 protocols. The WebSocket and HTTP/2 protocols enable full duplex communication between a server and a client over a long-running TCP connection. This type of communication is more interactive between the web server and the client, and can be bidirectional without the need for polling as required in HTTP-based implementations. These protocols have low overhead (unlike HTTP) and can reuse the same TCP connection for multiple request/responses resulting in a more efficient resource utilization. These protocols are designed to work over traditional HTTP ports of 80 and 443.

The application gateway directs application web traffic to specific resources in a backend pool. You assign listeners to ports, create rules, and add resources to a backend pool. For the sake of simplicity, this article uses a simple setup with a public front-end IP, a basic listener to host a single site on the application gateway, a basic request routing rule, and two virtual machines in the backend pool. 

For Azure to communicate between the resources that you create, it needs a virtual network. You can either create a new virtual network or use an existing one. In this example, you'll create a new virtual network while you create the application gateway. Application Gateway instances are created in separate subnets. You create two subnets in this example: one for the application gateway, and another for the backend servers.

In this exercise, you will:

+ Task 1: Create an application gateway
+ Task 2: Create virtual machines
+ Task 3: Add backend servers to backend pool
+ Task 4: Test the application gateway

## Task 1: Create an application gateway

1. Sign in to the [Azure portal](https://portal.azure.com/) with your Azure account.

1. On any Azure Portal page, in **Search resources, services and docs (G+/)**, enter application gateway, and then select **Application gateways** from the results.
    ![Azure Portal search for application gateway](/lab-media/az-700/search-application-gateway.png)

1. On the Application gateways page, select **+ Create**.

1. On the Create application gateway **Basics** tab, enter, or select the following information:

   | **Setting**         | **Value**                                    |
   | ------------------- | -------------------------------------------- |
   | Subscription        | Select your subscription.                    |
   | Resource group      | Select Create new ContosoResourceGroup       |
   | Application Gateway | ContosoAppGateway                            |
   | Region              | Select **East US**                           |
   | Virtual Network     | Select **Create new**                        |

1. In Create virtual network, enter, or select the following information:

   | **Setting**       | **Value**                          |
   | ----------------- | ---------------------------------- |
   | Name              | ContosoVNet                        |
   | **ADDRESS SPACE** |                                    |
   | Address range     | 10.0.0.0/16                        |
   | **SUBNETS**       |                                    |
   | Subnet name       | Change **default** to **AGSubnet** |
   | Address range     | 10.0.0.0/24                        |


1. Select **OK** to return to the Create application gateway Basics tab.

1. Accept the default values for the other settings and then select **Next: Frontends**.

1. On the **Frontends** tab, verify **Frontend IP address type** is set to **Public**.

1. Select **Add new** for the **Public IP address** and enter AGPublicIPAddress for the public IP address name, and then select **OK**.

1. Select **Next: Backends**.

1. On the **Backends** tab, select **Add a backend pool**.

1. On the **Add a backend pool** window that opens, enter the following values to create an empty backend pool:

    | **Setting**                      | **Value**   |
    | -------------------------------- | ----------- |
    | Name                             | BackendPool |
    | Add backend pool without targets | Yes         |

1. On the **Add a backend pool** window, select **Add** to save the backend pool configuration and return to the **Backends** tab.

1. On the **Backends** tab, select **Next: Configuration**.

1. On the **Configuration** tab, you'll connect the frontend and backend pool you created using a routing rule.

1. On the **Routing rules** column, select **Add a routing rule**.

1. On the **Rule name** box, enter **RoutingRule**.

1. For **Priority** enter **100**. 

1. On the **Listener** tab, enter or select the following information:

    | **Setting**   | **Value**         |
    | ------------- | ----------------- |
    | Listener name | Listener          |
    | Frontend IP   | Select **Public IPv4** |

1. Accept the default values for the other settings on the **Listener** tab.

    ![Azure Portal add an Application Gateway routing rule](/lab-media/az-700/Routing-rule-listener-tab.png)

1. Select the **Backend targets** tab to configure the rest of the routing rule.

1. On the **Backend targets** tab, enter or select the following information:

    | **Setting**      | **Value**      |
    | -------------    | -------------- |
    | Target type      | Backend pool   |
    | Backend Settings | **Add new** |

1. In **Add a Backend Setting**, enter or select the following information:

    | **Setting**          | **Value**   |
    | ------------------   | ----------- |
    | Backend setting name | HTTPSetting |
    | Backend port         | 80          |

1. Accept the default values for the other settings in the **Add a Backend Setting** window, then select **Add** to return to **Add a routing rule**.

1. Select **Add** to save the routing rule and return to the **Configuration** tab.

1. Select **Next: Tags** and then **Next: Review + create**.

1. Review the settings on the **Review + create** tab

1. Select **Create** to create the virtual network, the public IP address, and the application gateway.

1. It may take several minutes for Azure to create the application gateway. Wait until the deployment finishes successfully.

### Add a subnet for a backend servers

1. Search for and select the **ContosoVNet**. Verify the **AGSubnet** was created. 

1. To create the **BackendSubnet**, select **Settings** and then **Subnets**. Be sure to **Add** the subnet when finished.
   
   | **Setting**       | **Value**                          |
   | ----------------- | ---------------------------------- |
   | Subnet name       | BackendSubnet                      |
   | Address range     | 10.0.1.0/24                        |

## Task 2: Create virtual machines

1. In the Azure portal, select the Cloud Shell icon (top right). If necessary, configure the shell.  
    + Select **PowerShell**.
    + Select **No Storage Account required** and your **Subscription**, then select **Apply**.
    + Wait for the terminal to create and a prompt to be displayed.
      
1. On the toolbar of the Cloud Shell pane, select **Manage files** and then **Upload**. Upload the following files: **backend.json**, **backend.parameters.json**, and **install-iis.ps1**.The files are available for download from the repository, **\Allfiles\Exercises\M05** folder.

1. Deploy the following ARM templates to create the VMs needed for this exercise:

   >**Note**: You will be prompted to provide an Admin password. 

   ```powershell
   $RGName = "AzureResourceGroup"
   
   New-AzResourceGroupDeployment -ResourceGroupName $RGName -TemplateFile backend.json -TemplateParameterFile backend.parameters.json
   ```
   >**Note**: Take time to review the **backend.json** file. There are two virtual machines being deployed. This will take a few minutes. 

1. The command should complete successfully and list **BackendVM1** and **BackendVM2**.

### Install IIS on each virtual machine

1. Each backend server needs IIS installed.

1. Continue at the PowerShell prompt and use the provided script to install IIS on **BackendVM1**.

   ```powershell
   Invoke-AzVMRunCommand -ResourceGroupName 'AzureResourceGroup' -Name 'BackendVM1' -CommandId 'RunPowerShellScript' -ScriptPath 'install-iis.ps1'
   ```

   >**Note**: While you wait review the PowerShell script. Notice that the IIS home page is being customized to provide the virtual machine name.

1. Run the command again, this time for **BackendVM2**.

   ```powershell
   Invoke-AzVMRunCommand -ResourceGroupName 'AzureResourceGroup' -Name 'BackendVM2' -CommandId 'RunPowerShellScript' -ScriptPath 'install-iis.ps1'
   ```
   >**Note**: Each command will take a couple of minutes to complete.

## Task 3: Add backend servers to backend pool

1. On the Azure portal menu, select **All resources** or search for and select All resources. Then select **ContosoAppGateway**.

1. Under **Settings**, select **Backend pools**.

1. Select **BackendPool**.

1. On the Edit backend pool page, under **Backend targets**, in **Target type**, select **Virtual machine**.

1. Under **Target**, select **BackendVM1-nic.**

1. On **Target type**, select **Virtual machine**.

1. Under **Target**, select **BackendVM2-nic.**

   ![Azure Portal add target backends to backend pool](/lab-media/az-700/edit-backend-pool.png)

1. Select **Save** and wait for the targets to be added. 

1. Check to ensure the backend servers are healthy. Select **Monitoring** and then **Backend Health**. Both targets should be healthy. 

   ![Azure Portal check backend health.](/lab-media/az-700/contoso-backend-health.png)

## Task 4: Test the application gateway

Although IIS isn't required to create the application gateway, you installed it in this exercise to verify if Azure successfully created the application gateway.

### Use IIS to test the application gateway

1. Find the public IP address for the application gateway on its **Overview** page.

   ![Azure Portal look up Frontend Public IP address ](/lab-media/az-700/app-gw-public-ip.png)

1. Copy the public IP address, and then paste it into the address bar of your browser to browse that IP address.

1. Check the response. A valid response verifies that the application gateway was successfully created and can successfully connect with the backend.

   ![Broswer - display BackendVM1 or BackendVM2 depending which backend server reponds to request.](/lab-media/az-700/browse-to-backend.png)

1. Refresh the browser multiple times and you should see connections to both BackendVM1 and BackendVM2.

## Clean up resources

   >**Note**: Remember to remove any newly created Azure resources that you no longer use. Removing unused resources ensures you will not see unexpected charges.

1. On the Azure portal, open the **PowerShell** session within the **Cloud Shell** pane.

1. Delete all resource groups you created throughout the labs of this module by running the following command:

   ```powershell
   Remove-AzResourceGroup -Name 'IntLB-RG' -Force -AsJob
   ```

>**Note**: The command executes asynchronously (as determined by the -AsJob parameter), so while you will be able to run another PowerShell command immediately afterwards within the same PowerShell session, it will take a few minutes before the resource groups are actually removed.

## Extend your learning with Copilot

Copilot can assist you in learning how to use the Azure scripting tools. Copilot can also assist in areas not covered in the lab or where you need more information. Open an Edge browser and choose Copilot (top right) or navigate to *copilot.microsoft.com*. Take a few minutes to try these prompts.
+ How does the Azure Application Gateway route requests?
+ What security features does Azure Application Gateway include?
+ Compare the Azure Application Gateway with the Azure Load Balancer. Give examples of when to use each product.


## Learn more with self-paced training

+ [Introduction to Azure Application Gateway](https://learn.microsoft.com/training/modules/intro-to-azure-application-gateway/). This module explains what Azure Application Gateway does, how it works, and when you should choose to use Application Gateway as a solution to meet your organization's needs.
+ [Load balance your web service traffic with Application Gateway](https://learn.microsoft.com/training/modules/load-balancing-https-traffic-azure/). In this module, you learn how to create and configure and Application Gateway with URL path-based routing.
+ [Load balance HTTP(S) traffic in Azure](https://learn.microsoft.com/training/modules/load-balancing-https-traffic-azure/). In this module, you learn how to design and implement Azure Application Gateway.

## Key takeaways

Congratulations on completing the lab. Here are the main takeaways for this lab. 
+ Azure Application Gateway is a web traffic (OSI layer 7) load balancer that enables you to manage traffic to your web applications.
+ Application Gateway can make routing decisions based on additional attributes of an HTTP request, for example URI path or host headers.
+ Use Application Gateway for application hosted in a single region and when you need URL based routing.
