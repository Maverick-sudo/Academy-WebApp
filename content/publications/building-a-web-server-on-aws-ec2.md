---
title: "Building a Web Server on AWS EC2: From Manual Setup to CloudFormation Automation"
description: "Step-by-step walkthrough deploying an Apache web server on AWS EC2, securing traffic with SSL/TLS, and automating provisioning with CloudFormation."
author: "Maverick"
date: "2025-05-08"
series: "Cloud Infrastructure & Automation"
tags: ["aws", "ec2", "cloudformation", "apache", "ssl"]
attachments:
  - name: "Ec2_Webserver.yml"
    href: "/publication-files/building-a-web-server-on-aws-ec2/Ec2_Webserver.yml"
    description: "AWS CloudFormation template for automated EC2 web server provisioning"
---

Imagine launching a web server in the cloud. For most beginners, it’s a monumental task, but with the right tools, we can simplify the process while still learning the ropes of **AWS**, **Apache**, **SSL**, and **CloudFormation**.

In this journey, I’ll guide you through setting up a **web server** on **AWS EC2**, installing **Apache**, securing the connection with **SSL certificates**, and automating the process using **CloudFormation**. Along the way, you’ll see both the manual and automated approaches — the “manual” approach lets us learn every step thoroughly, while the “automated” approach saves us time and headaches in the future.

Let’s start with a manual configuration, then use **AWS CloudFormation** to replicate the setup automatically. We'll finish by connecting our **custom domain** and securing the server with **Let’s Encrypt SSL**.

### Part 1: The Manual Setup - Understanding the Basics

Before diving into automation, we’ll first manually configure the server. Think of this step as the “DIY” phase. While automation can save time, it’s important to understand the fundamental steps that go into setting up the server.

### Step 1: Launching the EC2 Instance

AWS EC2 (Elastic Compute Cloud) is the heart of cloud computing. It provides **scalable** **compute capacity**, and you can think of it as your virtual machine in the cloud. For our project, we’re using a **t2.micro** instance — a great choice for learning and small applications, especially since it falls under the AWS Free Tier.

Log into your **AWS Management Console** and navigate to **EC2**. Click **Launch Instance**, and select **Ubuntu** as the operating system. Choose **t2.micro** (because it's free within the AWS Free Tier). Set up a **Security Group** that allows traffic on:

- **Port 22 (SSH) :** So we can access the server.
- **Port 80 (HTTP) :** To serve our website.
- **Port 443 (HTTPS) :** For encrypted traffic (more on this soon).
- **Port 10000 :** For Webmin (our server management tool).

### Why EC2?

AWS EC2 is widely used for its flexibility and scalability. You can easily resize instances as your needs grow. Whether you’re building a small app or a full enterprise infrastructure, EC2 has you covered.

### EC2 Instance Launch Settings

![Diagram from page 2](/publications/building-a-web-server-on-aws-ec2/fig-p02-1.jpg)

![Diagram from page 2](/publications/building-a-web-server-on-aws-ec2/fig-p02-2.jpg)

![Diagram from page 3](/publications/building-a-web-server-on-aws-ec2/fig-p03-1.jpg)

![Diagram from page 3](/publications/building-a-web-server-on-aws-ec2/fig-p03-2.jpg)

### Step 2: Connecting via SSH

Once the instance is running, it’s time to **SSH into** it. Think of SSH as your secure tunnel to your remote server. By connecting via SSH, you can issue commands and configure the server as if you were sitting in front of it.

```
ssh -i Test_key_Pair.pem ubuntu@your-ec2-ip
```

Here, the **Test_key_Pair.pem** is your SSH key that AWS provided. You’ll need it to access your instance securely. Don’t lose it!

![Diagram from page 4](/publications/building-a-web-server-on-aws-ec2/fig-p04-1.jpg)

### Step 3: Installing Apache

Apache is one of the most popular **open-source web servers**. It’s easy to configure, well- documented, and robust enough for most web applications.

Let’s install Apache, enable it, and start it:

```
sudo apt update
sudo apt install -y apache2
sudo systemctl enable apache2
sudo systemctl start apache2
```

Now, Apache is up and running! Let’s replace the default Apache landing page with something more personalized.

echo "<h1> CloudFormation Web Server</h1><p>This page was deployed automatically via CloudFormation.</p>" > /var/www/html/index.html

### Why Apache?

Apache is a classic choice for web hosting. While there are newer web servers (like Nginx), Apache remains a solid, reliable option for hosting websites, making it a great tool for this lab.

### Apache Installation and HTML Page

![Diagram from page 5](/publications/building-a-web-server-on-aws-ec2/fig-p05-1.jpg)

![Diagram from page 5](/publications/building-a-web-server-on-aws-ec2/fig-p05-2.jpg)

![Diagram from page 5](/publications/building-a-web-server-on-aws-ec2/fig-p05-3.jpg)

![Diagram from page 6](/publications/building-a-web-server-on-aws-ec2/fig-p06-1.jpg)

### Step 4: Setting Up SSL with Let’s Encrypt

We need to ensure our website is secure. **SSL certificates** encrypt the data between the server and the client, which is crucial for user privacy and trust.

To get an SSL certificate for free, we’ll use **Let’s Encrypt**, a non-profit that provides free certificates.

First, we install **Certbot**, a tool for obtaining and managing Let’s Encrypt certificates:

```
sudo apt install -y certbot python3-certbot-apache
```

Now, let’s request an SSL certificate for our domain:

```
sudo certbot --apache -d yourdomain.com -d www.yourdomain.com
```

Certbot automatically configures Apache to use SSL. It’s as simple as that!

### Why Let’s Encrypt?

Let’s Encrypt is a game-changer for website security. It provides free SSL certificates and automates the installation and renewal process. This has become a best practice in the industry.

### Certbot SSL Installation

![Diagram from page 7](/publications/building-a-web-server-on-aws-ec2/fig-p07-1.jpg)

![Diagram from page 8](/publications/building-a-web-server-on-aws-ec2/fig-p08-1.jpg)

![Diagram from page 8](/publications/building-a-web-server-on-aws-ec2/fig-p08-2.jpg)

### Step 5: Auto-Renewing SSL Certificates

We don’t want to manually renew our certificates every 90 days. Instead, we set up a **cron job** to renew them automatically:

```
sudo crontab -e
```

Add the following line:

0 3 * * * certbot renew --quiet

Now, **Certbot** will automatically renew your SSL certificates every day at 3:00 AM.

### Cron Job for SSL Renewal

![Diagram from page 9](/publications/building-a-web-server-on-aws-ec2/fig-p09-1.jpg)

![Diagram from page 9](/publications/building-a-web-server-on-aws-ec2/fig-p09-2.jpg)

### Webmin Configuration

Before transitioning into automation, I took an extra step to enhance server management via a browser interface by configuring **Webmin**. This tool provides a rich GUI for system

administration tasks like user management, package updates, and more.

### Steps Taken

1. Downloaded and installed Webmin on the EC2 instance:
2. wget https://www.webmin.com/download/deb/webmin-current.deb
3. sudo dpkg -i webmin-current.deb
4. sudo apt --fix-broken install
5. Resolved permission error during the.deb install:

### Error encountered

N: Download is performed unsandboxed as root as file '/home/ubuntu/webmin_2.105_all.deb' couldn't be accessed by user '_apt'.

- **Fix:** We manually moved the.deb file and reran the install with the proper privileges.
6. Opened port 10000 for Webmin access:
7. Accessed Webmin via browser at:
8. https://your-server-ip:10000
9. Logged in with:
- **Username:** ubuntu
- **Password:** (set manually during the initial setup)

This gave me an alternative, secure way to manage the instance before proceeding with the CloudFormation setup in Part 2.

![Diagram from page 10](/publications/building-a-web-server-on-aws-ec2/fig-p10-1.jpg)

![Diagram from page 10](/publications/building-a-web-server-on-aws-ec2/fig-p10-2.jpg)

![Diagram from page 11](/publications/building-a-web-server-on-aws-ec2/fig-p11-1.jpg)

![Diagram from page 11](/publications/building-a-web-server-on-aws-ec2/fig-p11-2.jpg)

### Part 2: Automating the Process with CloudFormation

Now that we’ve manually set up our server, let’s make it repeatable. **AWS CloudFormation** allows us to automate the entire infrastructure deployment.

### Step 1: CloudFormation Template Creation

CloudFormation is like the **blueprint** of your AWS resources. It allows you to define and provision infrastructure using code. Here’s a basic YAML template that launches an EC2 instance, sets up Apache, and configures security groups.

```
AWSTemplateFormatVersion: '2010-09-09'
```

Description: > Launch an EC2 instance, install Apache web server, allow traffic on ports 80, 443, 22, and 10000 (Webmin), and display a custom HTML page.

This template defines:

An **EC2 instance** running **Ubuntu**. A **Security Group** allowing inbound traffic on the necessary ports. A **User Data** script that installs Apache and serves our custom page.

### Why CloudFormation?

CloudFormation is perfect for **Infrastructure as Code (IaC)**. It allows you to define your infrastructure in YAML or JSON and deploy it with the click of a button, ensuring consistency across multiple environments.

### CloudFormation Template Code

![Diagram from page 12](/publications/building-a-web-server-on-aws-ec2/fig-p12-1.jpg)

### Step 2: Deploying the Stack

After writing the template, we deploy it as a **CloudFormation Stack**:

1. Go to CloudFormation and click "Create Stack" .
2. Upload or paste your CloudFormation YAML template.
3. Enter the KeyName parameter (your EC2 key pair name) and launch the stack.

CloudFormation will then take care of everything, from creating the EC2 instance to setting up Apache.

### CloudFormation Stack Deployment

![Diagram from page 13](/publications/building-a-web-server-on-aws-ec2/fig-p13-1.jpg)

![Diagram from page 14](/publications/building-a-web-server-on-aws-ec2/fig-p14-1.jpg)

![Diagram from page 14](/publications/building-a-web-server-on-aws-ec2/fig-p14-2.jpg)

![Diagram from page 15](/publications/building-a-web-server-on-aws-ec2/fig-p15-1.jpg)

![Diagram from page 15](/publications/building-a-web-server-on-aws-ec2/fig-p15-2.jpg)

### Part 3: Connect Domain and Install SSL

Once our server is up and running, we connect our **custom domain** and **install the SSL** **certificate**.

### Step 1: Update DNS Settings

We use **Hostinger**, **GoDaddy**, or any other domain provider to create an **A record** that points to our EC2 instance's IP address.

### Domain Registrar DNS Settings

![Diagram from page 16](/publications/building-a-web-server-on-aws-ec2/fig-p16-1.jpg)

![Diagram from page 16](/publications/building-a-web-server-on-aws-ec2/fig-p16-2.jpg)

![Diagram from page 16](/publications/building-a-web-server-on-aws-ec2/fig-p16-3.jpg)

![Diagram from page 17](/publications/building-a-web-server-on-aws-ec2/fig-p17-1.jpg)

### Step 2: Install SSL Using Certbot

We SSH into our EC2 instance and run the same **Certbot** commands as before to install SSL:

```
sudo certbot --apache -d yourdomain.com -d www.yourdomain.com
```

Now, our website is secure, and we have **HTTPS** running.

![Diagram from page 17](/publications/building-a-web-server-on-aws-ec2/fig-p17-2.jpg)

### Conclusion: From Manual to Automated Deployment

With the manual setup, we learned how to configure and secure a web server step by step. Then, we took that knowledge and automated it using **AWS CloudFormation**, simplifying future deployments. By connecting a custom domain and adding SSL, we’ve built a **secure,** **scalable web server** hosted on AWS.

### Next Steps

Use this template as a base for scaling and adding more services. Explore integrating this setup with **AWS Elastic Load Balancers** or **Auto Scaling** for high availability.

You're absolutely right! Including the errors we encountered and how we resolved them adds a layer of authenticity to the tutorial. It provides real-world context and demonstrates problem-solving, which is invaluable for readers, especially those who might run into the same issues.

### Troubleshooting Common Errors During Setup

No journey is without its challenges! During the manual setup, we encountered a few issues. Here's a breakdown of the errors, what caused them, and how we fixed them.

### Error 1: "N: Download is performed unsandboxed as root as file '/home/ubuntu/webmin_2.105_all.deb' couldn't be accessed by user '_apt'. - pkgAcquire::Run (13: Permission denied)"

### What Happened?

While trying to install **Webmin** using the.deb package on our EC2 instance, we encountered the following error:

N: Download is performed unsandboxed as root as file '/home/ubuntu/webmin_2.105_all.deb' couldn't be accessed by user '_apt'. - pkgAcquire::Run (13: Permission denied)

### Cause of the Issue

This error occurs when the **APT package manager** (which handles package installation on Ubuntu) is run as root and doesn't have proper permissions for downloading the.deb package. The system is essentially trying to download the file without proper access rights.

### How We Resolved It

To resolve the issue, we had to fix the permissions of the directory where the file was being downloaded. Here’s the fix we applied:

1. Remove the partially downloaded file: First, we cleaned up the directory and removed any partially downloaded files:
2. sudo rm -f /home/ubuntu/webmin_2.105_all.deb
3. Install the package again with proper permissions: We tried running the installation again, but with elevated privileges to ensure the download happened correctly:
4. sudo dpkg -i webmin_2.105_all.deb

### Lesson Learned

When installing packages via dpkg, it’s important to ensure that the user running the command has the right permissions to download and install files. Running as root (without the proper environment) can sometimes interfere with the process, so checking permissions and file locations is critical.

### Terminal Output with the Error and Resolution

![Diagram from page 19](/publications/building-a-web-server-on-aws-ec2/fig-p19-2.jpg)

### Error 2: "403 Forbidden" After Installing Apache

### What Happened?

After setting up **Apache** and configuring the default page, we tried accessing the server via **http://your-ec2-ip**, but r eceived a **403 Forbidden** error.

### Cause of the Issue

This error typically occurs when Apache is not configured to allow public access to the directory containing the web page, or if file permissions are not set correctly.

### How We Resolved It

Here’s how we fixed the issue:

1. Check the directory permissions: We ensured that the directory /var/www/html where Apache serves files had the correct permissions:
2. sudo chown -R www-data:www-data /var/www/html
3. sudo chmod -R 755 /var/www/html
4. Check the Apache configuration: We confirmed that Apache’s configuration allowed access to the public directory. We edited the 000-default.conf file to make sure it allowed traffic:
5. sudo nano /etc/apache2/sites-available/000-default.conf
6. Then, we checked that the following lines were set up correctly:
7. <Directory /var/www/html>
8. Options Indexes FollowSymLinks
9. AllowOverride All
10. Require all granted
11. </Directory>
12. Restart Apache: After modifying the configurations, we restarted Apache to apply the changes:
13. sudo systemctl restart apache2

### Lesson Learned

Permissions and Apache configurations are critical when setting up a web server. Always check both the filesystem permissions and the Apache configuration to ensure everything is set up correctly.

### Error 3: "SSL Certificate Installation Failed"

### What Happened?

After configuring **SSL with Let’s Encrypt**, we encountered a **certificate installation failure**.

### Cause of the Issue

This happened because the **HTTP-01 challenge** used by Let’s Encrypt requires the server to be accessible over **HTTP** (port 80). However, since we didn’t have port 80 open in our security group at the time, the certificate installation failed.

### How We Resolved It

To fix this, we:

1. Checked our Security Group: We confirmed that **port 80** was open in the EC2 security group.
2. Re-ran the Certbot Command: After ensuring port 80 was open, we re-ran the Certbot command to obtain the SSL certificate:
3. sudo certbot --apache -d yourdomain.com
4. Verified the SSL Certificate: After Certbot successfully issued the certificate, we verified it by visiting the site via **https://yourdomain.com**.

### Lesson Learned

When using Let’s Encrypt, it’s essential to have port 80 open temporarily for the HTTP-01 challenge. Once the certificate is installed, we can secure the server with HTTPS, and traffic on port 80 can be redirected to HTTPS.

### Conclusion: Troubleshooting Made Easy

Every server setup comes with its fair share of challenges, but with persistence and careful troubleshooting, the solutions are always within reach. By addressing the errors above, we were able to learn valuable lessons about permissions, Apache configurations, and SSL setup.

In the next part of this tutorial, we'll see how **CloudFormation** can streamline the process and eliminate the need for manual intervention. However, having a solid understanding of the manual steps ensures that when something goes wrong, we know exactly how to troubleshoot and resolve it.

### What We’ve Learned

1. **Apache setup:** Configuring Apache correctly is vital, from ensuring permissions to modifying the configuration files.
2. **SSL certificates with Let’s Encrypt:** Let’s Encrypt makes SSL accessible and free, but we must ensure the server is properly accessible during the certificate issuance process.
3. **Troubleshooting:** Every error provides a learning opportunity. Fixing issues with the right approach not only resolves problems but also enhances your understanding of the tools.

### Final Thoughts

I hope this blog has made the process of setting up a web server on **AWS EC2** more approachable. Whether you're just starting or have some experience under your belt, there’s always something new to learn in the world of cloud computing. Stay tuned for more tutorials as we continue to automate and scale our cloud infrastructure!
