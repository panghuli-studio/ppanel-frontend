# Continuous integration

Pull-request updates cancel obsolete validation runs. Runs on integration branches
and release operations finish normally. Existing test commands and required check
names are preserved. Public repository jobs use standard GitHub-hosted runners;
private jobs keep their organization runner configuration.

PR-target automation uses the pull-request number as its cancellation key.
Issue, comment and manual events have unique run groups, so events from different
issues cannot replace pending deliveries.
