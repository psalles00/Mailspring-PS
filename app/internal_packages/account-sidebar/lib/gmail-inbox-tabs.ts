import {
  Account,
  Actions,
  DatabaseStore,
  MailboxPerspective,
  MutableQuerySubscription,
  Thread,
  Utils,
} from 'mailspring-exports';
import SidebarItem from './sidebar-item';

const tabs = {
  primary: 'Primário',
  promotions: 'Promoções',
  social: 'Social',
  updates: 'Atualizações',
};

class GmailTabSubscription extends MutableQuerySubscription<Thread> {
  private viewport = { start: 0, end: 0 };
  private stop: () => void;
  private pending = true;
  private searchId = Utils.generateTempId();

  constructor(
    private accountId: string,
    category: string
  ) {
    super(null, { emitResultSet: true });
    const pageResults = this.replaceRange;
    this.replaceRange = (viewport) => {
      this.viewport = viewport;
      pageResults(viewport);
    };
    this.stop = Actions.remoteSearchResultReceived.listen((result) => {
      if (result.id !== this.searchId || result.accountId !== accountId) return;
      this.pending = !result.done;
      if (result.error || result.errors?.length) {
        AppEnv.showErrorDialog('Falha ao consultar a categoria no Gmail.');
        return;
      }
      if (!Array.isArray(result.threadIds)) return;
      const ids = result.threadIds.length ? result.threadIds : ['no-matches'];
      this.replaceQuery(
        DatabaseStore.findAll<Thread>(Thread)
          .where({ accountId, id: ids })
          .order(Thread.attributes.lastMessageReceivedTimestamp.descending())
          .page(this.viewport.start, this.viewport.end)
      );
    });
    AppEnv.mailsyncBridge.sendMessageToAccount(accountId, {
      type: 'search-remote',
      searchId: this.searchId,
      gmailRaw: 'in:inbox category:' + category,
      limit: 2147483647,
      fetchLimit: 0,
    });
  }

  onLastCallbackRemoved() {
    this.stop();
    if (this.pending && AppEnv.mailsyncBridge.clients()[this.accountId]?.spawned) {
      AppEnv.mailsyncBridge.sendMessageToAccount(this.accountId, {
        type: 'search-remote-cancel',
        searchId: this.searchId,
      });
    }
  }
}

class GmailTab extends MailboxPerspective {
  constructor(
    accountId: string,
    private tabKey: keyof typeof tabs
  ) {
    super([accountId]);
    this.name = tabs[tabKey];
    this.iconName = 'inbox.png';
  }
  threads() {
    return new GmailTabSubscription(this.accountIds[0], this.tabKey);
  }
}

export function gmailInboxTabs(account: Account) {
  if (account.provider !== 'gmail') return [];
  return (Object.keys(tabs) as Array<keyof typeof tabs>).map((category) =>
    SidebarItem.forPerspective(
      account.id + '-gmail-' + category,
      new GmailTab(account.id, category)
    )
  );
}
