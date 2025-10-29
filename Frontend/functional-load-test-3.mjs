import { chromium } from 'playwright';
import { setTimeout } from 'timers/promises';
import { writeFile } from 'fs/promises';

const BASE_URL = 'http://localhost:8082';
const MAX_USERS = 100;
const RAMP_UP_INTERVAL = 10; // Add 10 users at a time
const TEST_DURATION = 60000; // 1 minute per batch

async function simulateUserActions(page, userId) {
  const metrics = {
    navigationTime: 0,
    loginTime: 0,
    dashboardLoadTime: 0,
    problemSelectionTime: 0,
    errors: []
  };

  try {
    // Measure page navigation
    const navigationStart = Date.now();
    await page.goto(`${BASE_URL}/login`);
    metrics.navigationTime = Date.now() - navigationStart;

    // Wait for the page to be interactive
    await page.waitForLoadState('domcontentloaded');

    // Login
    const loginStart = Date.now();
    await page.waitForSelector('input[type="email"]');
    await page.fill('input[type="email"]', `test${userId}@example.com`);
    await page.fill('input[type="password"]', 'password123');
    await page.click('button:has-text("Login")');
    metrics.loginTime = Date.now() - loginStart;

    // Load Dashboard
    const dashboardStart = Date.now();
    try {
      await page.waitForURL('**/participant', { timeout: 5000 });
      await page.waitForLoadState('domcontentloaded');
      metrics.dashboardLoadTime = Date.now() - dashboardStart;
    } catch (error) {
      metrics.errors.push({
        action: 'Dashboard Load',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }

    // Select Problem (if available)
    const selectionStart = Date.now();
    try {
      const problems = await page.$$('.problem-card');
      if (problems.length > 0) {
        await problems[0].click();
        await page.click('button:has-text("Select Problem")');
        metrics.problemSelectionTime = Date.now() - selectionStart;
      }
    } catch (error) {
      metrics.errors.push({
        action: 'Problem Selection',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }

  } catch (error) {
    metrics.errors.push({
      action: 'General',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }

  return metrics;
}

async function monitorSystemResources() {
  // Monitor memory usage
  const used = process.memoryUsage();
  return {
    timestamp: new Date().toISOString(),
    heapUsed: Math.round(used.heapUsed / 1024 / 1024),
    heapTotal: Math.round(used.heapTotal / 1024 / 1024),
    rss: Math.round(used.rss / 1024 / 1024)
  };
}

async function runLoadTest() {
  console.log('Starting Load Test');
  console.log('=================');

  const results = {
    userMetrics: [],
    systemMetrics: [],
    errors: []
  };

  const browser = await chromium.launch({
    headless: true
  });

  for (let userBatch = RAMP_UP_INTERVAL; userBatch <= MAX_USERS; userBatch += RAMP_UP_INTERVAL) {
    console.log(`\nTesting with ${userBatch} concurrent users`);
    
    const userPromises = [];
    const batchStart = Date.now();

    // Create user sessions
    for (let i = 1; i <= userBatch; i++) {
      const context = await browser.newContext();
      const page = await context.newPage();
      
      userPromises.push(
        simulateUserActions(page, i)
          .then(metrics => {
            results.userMetrics.push({
              userId: i,
              batchSize: userBatch,
              timestamp: new Date().toISOString(),
              ...metrics
            });
          })
          .catch(error => {
            results.errors.push({
              userId: i,
              batchSize: userBatch,
              error: error.message,
              timestamp: new Date().toISOString()
            });
          })
          .finally(() => context.close())
      );

      // Add small delay between user starts to prevent overwhelming the server
      await setTimeout(100);
    }

    // Monitor system resources during the test
    const monitoringInterval = setInterval(async () => {
      results.systemMetrics.push(await monitorSystemResources());
    }, 5000);

    // Wait for all user simulations to complete
    await Promise.all(userPromises);
    clearInterval(monitoringInterval);

    // Calculate batch metrics
    const batchMetrics = results.userMetrics
      .filter(m => m.batchSize === userBatch);
    
    const avgNavigationTime = batchMetrics.reduce((sum, m) => sum + m.navigationTime, 0) / batchMetrics.length;
    const avgLoginTime = batchMetrics.reduce((sum, m) => sum + m.loginTime, 0) / batchMetrics.length;
    const avgDashboardTime = batchMetrics.reduce((sum, m) => sum + m.dashboardLoadTime, 0) / batchMetrics.length;
    const errorCount = results.errors.filter(e => e.batchSize === userBatch).length;

    console.log('\nBatch Results:');
    console.log(`Concurrent Users: ${userBatch}`);
    console.log(`Average Navigation Time: ${avgNavigationTime.toFixed(2)}ms`);
    console.log(`Average Login Time: ${avgLoginTime.toFixed(2)}ms`);
    console.log(`Average Dashboard Load Time: ${avgDashboardTime.toFixed(2)}ms`);
    console.log(`Errors: ${errorCount}`);

    if (errorCount > 0) {
      console.log('\nError Sample:');
      const batchErrors = results.errors.filter(e => e.batchSize === userBatch);
      batchErrors.slice(0, 3).forEach(error => {
        console.log(`- User ${error.userId}: ${error.error}`);
      });
    }

    // Check if error rate is too high
    const errorRate = errorCount / userBatch;
    if (errorRate > 0.2) { // More than 20% error rate
      console.log('\nHigh error rate detected. Stopping test.');
      break;
    }

    // Wait before next batch
    await setTimeout(5000);
  }

  await browser.close();

  // Generate final report
  console.log('\nFinal Test Results');
  console.log('=================');
  
  // Calculate overall metrics
  const totalUsers = results.userMetrics.length;
  const totalErrors = results.errors.length;
  const avgNavigationTime = results.userMetrics.reduce((sum, m) => sum + m.navigationTime, 0) / totalUsers;
  const avgLoginTime = results.userMetrics.reduce((sum, m) => sum + m.loginTime, 0) / totalUsers;
  const avgDashboardTime = results.userMetrics.reduce((sum, m) => sum + m.dashboardLoadTime, 0) / totalUsers;

  console.log(`Total Users Tested: ${totalUsers}`);
  console.log(`Total Errors: ${totalErrors}`);
  console.log(`Overall Error Rate: ${((totalErrors / totalUsers) * 100).toFixed(2)}%`);
  console.log(`Average Navigation Time: ${avgNavigationTime.toFixed(2)}ms`);
  console.log(`Average Login Time: ${avgLoginTime.toFixed(2)}ms`);
  console.log(`Average Dashboard Load Time: ${avgDashboardTime.toFixed(2)}ms`);

  if (totalErrors > 0) {
    console.log('\nCommon Errors:');
    const errorTypes = results.errors.reduce((acc, err) => {
      acc[err.error] = (acc[err.error] || 0) + 1;
      return acc;
    }, {});
    Object.entries(errorTypes)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .forEach(([error, count]) => {
        console.log(`- ${error}: ${count} occurrences`);
      });
  }

  // Save detailed results to file
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  await writeFile(
    `load-test-results-${timestamp}.json`,
    JSON.stringify(results, null, 2)
  );

  console.log(`\nDetailed results saved to load-test-results-${timestamp}.json`);
}

// Run the test
console.log('Starting functional load test with accurate timing...');
runLoadTest().catch(console.error);