import { mkdir, writeFile } from 'node:fs/promises';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is not set; skipping live GitHub data fetch.');
  process.exit(0);
}

const config = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('./config.json', import.meta.url), 'utf8'));
const now = new Date();
const from = new Date(now);
from.setUTCFullYear(now.getUTCFullYear() - 1);
from.setUTCHours(0, 0, 0, 0);
const query = `query Profile($login:String!,$from:DateTime!,$to:DateTime!) {
  user(login:$login) {
    followers { totalCount }
    repositories(ownerAffiliations:OWNER,first:100,privacy:PUBLIC,orderBy:{field:UPDATED_AT,direction:DESC}) {
      totalCount
      nodes { name url description stargazerCount primaryLanguage { name } repositoryTopics(first:8) { nodes { topic { name } } }
        languages(first:10,orderBy:{field:SIZE,direction:DESC}) { edges { size node { name } } }
      }
    }
    contributionsCollection(from:$from,to:$to) {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    }
  }
}`;

const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  body: JSON.stringify({ query, variables: { login: config.username, from: from.toISOString(), to: now.toISOString() } })
});
const result = await response.json();
if (!response.ok || result.errors?.length) throw new Error(result.errors?.[0]?.message || `GitHub GraphQL returned ${response.status}`);
if (!result.data?.user) throw new Error(`GitHub user ${config.username} was not returned`);

const user = result.data.user;
const collection = user.contributionsCollection;
const repositories = user.repositories.nodes;
const languageBytes = new Map();
for (const repo of repositories) for (const edge of repo.languages.edges) {
  languageBytes.set(edge.node.name, (languageBytes.get(edge.node.name) || 0) + edge.size);
}
const payload = {
  fetchedAt: now.toISOString(),
  username: config.username,
  commits: collection.totalCommitContributions,
  pullRequests: collection.totalPullRequestContributions,
  issues: collection.totalIssueContributions,
  stars: repositories.reduce((sum, repo) => sum + repo.stargazerCount, 0),
  repositories: user.repositories.totalCount,
  followers: user.followers.totalCount,
  totalContributions: collection.contributionCalendar.totalContributions,
  days: collection.contributionCalendar.weeks.flatMap(week => week.contributionDays),
  languages: [...languageBytes].map(([name, bytes]) => ({ name, bytes })).sort((a, b) => b.bytes - a.bytes),
  publicRepositories: repositories.map(repo => ({
    name: repo.name, url: repo.url, description: repo.description,
    language: repo.primaryLanguage?.name || 'Other', stars: repo.stargazerCount,
    topics: repo.repositoryTopics.nodes.map(node => node.topic.name)
  }))
};
const out = new URL('./data/github.json', import.meta.url);
await mkdir(new URL('./data/', import.meta.url), { recursive: true });
await writeFile(out, JSON.stringify(payload, null, 2) + '\n');
console.log(`Saved live GitHub data for ${config.username} to profile/data/github.json`);
