// PaginationPlus.ts
import { Extension } from "@tiptap/core";
import { EditorState, Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";


interface PaginationPlusOptions {
  pageHeight: number;
  pageGap: number;
  pageBreakBackground: string;
  pageHeaderHeight: number;
  pageGapBorderSize: number;
  footerRight: string;
  footerLeft: string;
  headerRight: string;
  headerLeft: string;
}

const pagination_meta_key = "PAGINATION_META_KEY";

export const PaginationPlus = Extension.create<PaginationPlusOptions>({
  name: "PaginationPlus",
  addOptions() {
    return {
      pageHeight: 800,
      pageGap: 50,
      pageGapBorderSize: 1,
      pageBreakBackground: "#ffffff",
      pageHeaderHeight: 10,
      footerRight: "{page}",
      footerLeft: "",
      headerRight: "",
      headerLeft: "",
    };
  },
  onCreate() {
    const targetNode = this.editor.view.dom;
    targetNode.classList.add("rm-with-pagination");
    const config = { attributes: true, childList: true, subtree: true };
    const _pageHeaderHeight = this.options.pageHeaderHeight;
    const _pageHeight = this.options.pageHeight - _pageHeaderHeight * 2;

    const style = document.createElement("style");
    style.dataset.rmPaginationStyle = "";

    style.textContent = `
      .rm-with-pagination {
        counter-reset: page-number;
      }
      .rm-with-pagination .rm-page-footer {
        counter-increment: page-number;
      }
      .rm-with-pagination .rm-page-break.last-page ~ .rm-page-break {
        display: none;
      }
      .rm-with-pagination .rm-page-break.last-page .rm-pagination-gap {
        display: none;
      }
      .rm-with-pagination .rm-page-break.last-page .rm-page-header {
        display: none;
      }
      .rm-with-pagination table tr td,
      .rm-with-pagination table tr th {
        word-break: break-all;
      }
      .rm-with-pagination table > tr {
        display: grid;
        min-width: 100%;
      }
      .rm-with-pagination table {
        border-collapse: collapse;
        width: 100%;
        display: contents;
      }
      .rm-with-pagination table tbody{
        display: table;
        max-height: 300px;
        overflow-y: auto;
      }
      .rm-with-pagination table tbody > tr{
        display: table-row !important;
      }
      .rm-with-pagination p:has(br.ProseMirror-trailingBreak:only-child) {
        display: table;
        width: 100%;
      }
      .rm-with-pagination [data-document-container="true"] p:has(br.ProseMirror-trailingBreak:only-child) {
        display: table;
        width: 100%;
      }
      .rm-with-pagination .table-row-group {
        max-height: ${_pageHeight}px;
        overflow-y: auto;
        width: 100%;
      }
      .rm-with-pagination .rm-page-footer-left,
      .rm-with-pagination .rm-page-footer-right,
      .rm-with-pagination .rm-page-header-left,
      .rm-with-pagination .rm-page-header-right {
        display: inline-block;
      }
      .rm-with-pagination .rm-page-header-left,
      .rm-with-pagination .rm-page-header-right{
        padding-top: 15px !important;
      }

      .rm-with-pagination .rm-page-header-left,
      .rm-with-pagination .rm-page-footer-left{
        float: left;
        margin-left: 25px;
      }
      .rm-with-pagination .rm-page-header-right,
      .rm-with-pagination .rm-page-footer-right{
        float: right;
        margin-right: 25px;
      }
      .rm-with-pagination .rm-page-number::before {
        content: counter(page-number);
      }
      .rm-with-pagination .rm-first-page-header{
        display: inline-flex;
        justify-content: space-between;
        width: 100%;
        padding-top: 15px !important;
      }
    `;
    document.head.appendChild(style);

    const _pageGap = this.options.pageGap;
    const _pageGapBorderSize = this.options.pageGapBorderSize;

    const refreshPage = (targetNode: HTMLElement) => {
      
      const target = Array.from(targetNode.children).find(
        (child) => child.id === "pages"
      );
      if (!target) {
        return;
      }
      
      // Method 1: Look for document containers
      const documentContainers = targetNode.querySelectorAll('[data-document-container="true"]');
      
      let contentElements: HTMLElement[] = [];
      
      if (documentContainers.length > 0) {
        documentContainers.forEach((container, index) => {
          const children = Array.from(container.children) as HTMLElement[];
          contentElements.push(...children);
        });
      } else {
        // Fallback: get all children except pages
        const allChildren = Array.from(targetNode.children) as HTMLElement[];
        contentElements = allChildren.filter(child => child.id !== 'pages' && !child.hasAttribute('data-rm-pagination'));
      }

      const pageElements = [
        ...target.querySelectorAll(".page"),
      ] as HTMLElement[];
      

      const pageTops = pageElements
        .map((el) => el.offsetTop)
        .filter((top) => top !== 0);

      pageTops.push(Infinity);
      

      const pagesWithContent = new Set();

      // Check each content element against page boundaries
      contentElements.forEach((element, index) => {
        const top = element.offsetTop;
        const height = element.offsetHeight;
        
        for (let i = 0; i < pageTops.length - 1; i++) {
          if (top >= pageTops[i] && top < pageTops[i + 1]) {
            pagesWithContent.add(i + 1);
            break;
          }
        }
      });


      const maxPage =
        pagesWithContent.size > 0
          ? Math.max(...Array.from(pagesWithContent as Set<number>))
          : 0;


      const _maxPage = maxPage + 2;
      const newMinHeight = `${
        _maxPage * this.options.pageHeight +
        (_maxPage - 1) * (_pageGap + 2 * _pageGapBorderSize)
      }px`;
      
      targetNode.style.minHeight = newMinHeight;
      
      if (maxPage + 1 < target.children.length) {
        Array.from(target.children).forEach(child => {
          child.classList.remove("last-page");
        });
        target.children[maxPage + 1].classList.add("last-page");
      }
    };

    const callback = (
      mutationList: MutationRecord[],
      observer: MutationObserver
    ) => {
      setTimeout(() => refreshPage(targetNode), 50);
    };

    const observer = new MutationObserver(callback);
    observer.observe(targetNode, config);
    
    // Force immediate refresh
    setTimeout(() => refreshPage(targetNode), 500);
    
    this.editor.view.dispatch(
      this.editor.view.state.tr.setMeta(pagination_meta_key, true)
    );
  },

  addProseMirrorPlugins() {
    const pageOptions = this.options;
    return [
      new Plugin({
        key: new PluginKey("pagination"),

        state: {
          init(_, state) {
            const widgetList = createDecoration(state, pageOptions);
            return DecorationSet.create(state.doc, widgetList);
          },
          apply(tr, oldDeco, oldState, newState) {
            if (tr.docChanged || tr.getMeta(pagination_meta_key)) {
              const widgetList = createDecoration(newState, pageOptions);
              return DecorationSet.create(newState.doc, [...widgetList]);
            }
            return oldDeco;
          },
        },

        props: {
          decorations(state: EditorState) {
            return this.getState(state) as DecorationSet;
          },
        },
      }),
    ];
  },
});

function createDecoration(
  state: EditorState,
  pageOptions: PaginationPlusOptions
): Decoration[] {
  const pageWidget = Decoration.widget(
    0,
    (view) => {
      
      const _extraPages = 5;
      const _pageGap = pageOptions.pageGap;
      const _pageHeaderHeight = pageOptions.pageHeaderHeight;
      const _pageHeight = pageOptions.pageHeight - _pageHeaderHeight * 2;
      const _pageBreakBackground = pageOptions.pageBreakBackground;
      const _pageGapBorderSize = pageOptions.pageGapBorderSize;

      // Calculate total height with a simple method first
      let totalHeight = 0;
      
      // Wait a moment for DOM to be ready
      setTimeout(() => {
        
        const documentContainers = view.dom.querySelectorAll('[data-document-container="true"]');
        
        if (documentContainers.length > 0) {
          documentContainers.forEach((container, index) => {
            const children = Array.from(container.children) as HTMLElement[];
            
            children.forEach((child, childIndex) => {
              const height = child.getBoundingClientRect().height;
              totalHeight += height;
            });
          });
        } else {
          // Simple fallback
          const allChildren = Array.from(view.dom.children) as HTMLElement[];
          allChildren.forEach(child => {
            if (child.id !== 'pages' && !child.hasAttribute('data-rm-pagination')) {
              totalHeight += child.getBoundingClientRect().height;
            }
          });
        }
        
        
        const pages = Math.ceil(totalHeight / _pageHeight);
        
      }, 200);

      // For now, create a reasonable number of pages
      const estimatedPages = 10; // Start with 10 pages as a test
      

      const breakerWidth = view.dom.clientWidth;
      const el = document.createElement("div");
      el.dataset.rmPagination = "true";

      const pageBreakDefinition = ({
        firstPage = false,
      }: {
        firstPage: boolean;
      }) => {
        const pageContainer = document.createElement("div");
        pageContainer.classList.add("rm-page-break");

        const page = document.createElement("div");
        page.classList.add("page");
        page.style.position = "relative";
        page.style.float = "left";
        page.style.clear = "both";
        page.style.marginTop = firstPage
          ? `calc(${_pageHeaderHeight}px + ${_pageHeight}px)`
          : _pageHeight + "px";

        const pageBreak = document.createElement("div");
        pageBreak.classList.add("breaker");
        pageBreak.style.width = `calc(${breakerWidth}px)`;
        pageBreak.style.marginLeft = `calc(calc(calc(${breakerWidth}px - 100%) / 2) - calc(${breakerWidth}px - 100%))`;
        pageBreak.style.marginRight = `calc(calc(calc(${breakerWidth}px - 100%) / 2) - calc(${breakerWidth}px - 100%))`;
        pageBreak.style.position = "relative";
        pageBreak.style.float = "left";
        pageBreak.style.clear = "both";
        pageBreak.style.left = "0px";
        pageBreak.style.right = "0px";
        pageBreak.style.zIndex = "2";

        const pageFooter = document.createElement("div");
        pageFooter.classList.add("rm-page-footer");
        pageFooter.style.height = _pageHeaderHeight + "px";

        const footerRight = pageOptions.footerRight.replace(
          "{page}",
          `<span class="rm-page-number"></span>`
        );
        const footerLeft = pageOptions.footerLeft.replace(
          "{page}",
          `<span class="rm-page-number"></span>`
        );

        const pageFooterLeft = document.createElement("div");
        pageFooterLeft.classList.add("rm-page-footer-left");
        pageFooterLeft.innerHTML = footerLeft;

        const pageFooterRight = document.createElement("div");
        pageFooterRight.classList.add("rm-page-footer-right");
        pageFooterRight.innerHTML = footerRight;

        pageFooter.append(pageFooterLeft);
        pageFooter.append(pageFooterRight);

        const pageSpace = document.createElement("div");
        pageSpace.classList.add("rm-pagination-gap");
        pageSpace.style.height = _pageGap + "px";
        pageSpace.style.borderLeft = "1px solid";
        pageSpace.style.borderRight = "1px solid";
        pageSpace.style.position = "relative";
        pageSpace.style.setProperty("width", "calc(100% + 2px)", "important");
        pageSpace.style.left = "-1px";
        pageSpace.style.backgroundColor = _pageBreakBackground;
        pageSpace.style.borderLeftColor = _pageBreakBackground;
        pageSpace.style.borderRightColor = _pageBreakBackground;

        const pageHeader = document.createElement("div");
        pageHeader.classList.add("rm-page-header");
        pageHeader.style.height = _pageHeaderHeight + "px";

        const pageHeaderLeft = document.createElement("div");
        pageHeaderLeft.classList.add("rm-page-header-left");
        pageHeaderLeft.innerHTML = pageOptions.headerLeft;

        const pageHeaderRight = document.createElement("div");
        pageHeaderRight.classList.add("rm-page-header-right");
        pageHeaderRight.innerHTML = pageOptions.headerRight;

        pageHeader.append(pageHeaderLeft, pageHeaderRight);

        pageBreak.append(pageFooter, pageSpace, pageHeader);
        pageContainer.append(page, pageBreak);

        return pageContainer;
      };

      const page = pageBreakDefinition({ firstPage: false });
      const firstPage = pageBreakDefinition({ firstPage: true });
      const fragment = document.createDocumentFragment();

      for (let i = 0; i < estimatedPages + _extraPages; i++) {
        if (i === 0) {
          fragment.appendChild(firstPage.cloneNode(true));
        } else {
          fragment.appendChild(page.cloneNode(true));
        }
      }
      el.append(fragment);
      el.id = "pages";

      return el;
    },
    { side: -1 }
  );

  const firstHeaderWidget = Decoration.widget(
    0,
    () => {
      const el = document.createElement("div");
      el.style.position = "relative";
      el.classList.add("rm-first-page-header");

      const pageHeaderLeft = document.createElement("div");
      pageHeaderLeft.classList.add("rm-first-page-header-left");
      pageHeaderLeft.innerHTML = pageOptions.headerLeft;
      el.append(pageHeaderLeft);

      const pageHeaderRight = document.createElement("div");
      pageHeaderRight.classList.add("rm-first-page-header-right");
      pageHeaderRight.innerHTML = pageOptions.headerRight;
      el.append(pageHeaderRight);

      el.style.height = `${pageOptions.pageHeaderHeight}px`;
      return el;
    },
    { side: -1 }
  );

  const lastFooterWidget = Decoration.widget(
    state.doc.content.size,
    () => {
      const el = document.createElement("div");
      el.style.height = `${pageOptions.pageHeaderHeight}px`;
      return el;
    },
    { side: 1 }
  );

  return [pageWidget, firstHeaderWidget, lastFooterWidget];
}
