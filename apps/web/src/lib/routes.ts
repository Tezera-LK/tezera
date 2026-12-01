// Every URL in the web portal, in one place.
// Links, redirects and the sidebar all build their URLs from here, so renaming a URL word means
// changing this file and the matching folder under app/.
// Once real people share public links, keep the old address working with a permanent redirect.
const segment = (id: string) => encodeURIComponent(id);

export const routes = {
  home: "/",

  // the auth screens (EN-04, app/(auth)). /login and /signup are the default ones; they send you
  // to the attendee screens.
  logIn: "/login",
  signUp: "/signup",

  // signed in, any role
  dashboard: "/dashboard",
  // ?type= picks a tab: bookings, stalls, messages or account
  notifications: "/notifications",
  // the top bar's search box submits here as ?q=; ?tab= picks providers, events or communities
  search: "/search",
  searchFor: (query: string) => `/search?q=${encodeURIComponent(query)}`,

  // signed in, one role each. Each role's tools share its sign-up address: /vendor/login, /vendor.
  organiserTools: "/organiser",
  // an organiser's own events (Figma O07–O16, O51–O57); ?tab= on the list picks drafts or past
  myEvents: "/organiser/events",
  newEvent: "/organiser/events/new",
  manageEvent: (eventId: string) => `/organiser/events/${segment(eventId)}`,
  editEvent: (eventId: string) => `/organiser/events/${segment(eventId)}/edit`,
  eventPublished: (eventId: string) => `/organiser/events/${segment(eventId)}/published`,
  previewEvent: (eventId: string) => `/organiser/events/${segment(eventId)}/preview`,
  eventQa: (eventId: string) => `/organiser/events/${segment(eventId)}/qa`,
  eventBoard: (eventId: string) => `/organiser/events/${segment(eventId)}/board`,
  // the Stalls tab (O13); its dialogs (O72–O76) open with ?dialog=
  eventStalls: (eventId: string) => `/organiser/events/${segment(eventId)}/stalls`,
  // the Hiring tab (O14), and hiring across events: find providers (O17), a profile (O18), a
  // booking request (O19, O77, O78) and a job post (O20, O79, O21, O89)
  eventHiring: (eventId: string) => `/organiser/events/${segment(eventId)}/hiring`,
  hiring: "/organiser/hiring",
  provider: (providerId: string) => `/organiser/hiring/providers/${segment(providerId)}`,
  requestBooking: (providerId: string) => `/organiser/hiring/providers/${segment(providerId)}/request`,
  bookingRequest: (requestId: string) => `/organiser/hiring/requests/${segment(requestId)}`,
  requestSent: (requestId: string) => `/organiser/hiring/requests/${segment(requestId)}/sent`,
  newJob: "/organiser/hiring/jobs/new",
  job: (jobId: string) => `/organiser/hiring/jobs/${segment(jobId)}`,
  jobPosted: (jobId: string) => `/organiser/hiring/jobs/${segment(jobId)}/posted`,
  // a booking (O22) and its new-terms page (O83); its dialogs (O84, O87, O88) open with ?dialog=
  booking: (bookingId: string) => `/organiser/bookings/${segment(bookingId)}`,
  bookingTerms: (bookingId: string) => `/organiser/bookings/${segment(bookingId)}/terms`,
  // payments (O60), connecting PayHere (O61), paying one instalment (O62) and its outcome (O63,
  // O65), and a receipt (O64)
  payments: "/organiser/payments",
  connectPayments: "/organiser/payments/connect",
  payInstalment: (bookingId: string, part: number) => `/organiser/payments/pay/${segment(bookingId)}/${part}`,
  paymentFailed: (bookingId: string, part: number) => `/organiser/payments/pay/${segment(bookingId)}/${part}/failed`,
  receipt: (receiptId: string) => `/organiser/payments/receipts/${segment(receiptId)}`,
  paymentDone: (receiptId: string) => `/organiser/payments/receipts/${segment(receiptId)}/done`,
  // the feed (O26; ?type=reel is O99, ?comments=<post> opens O94) and analytics (O50)
  feed: "/organiser/feed",
  analytics: "/organiser/analytics",
  // the organiser's own profile (O27, ?tab=past is O45, ?dialog=share is O44), editing it (O42)
  // and their followers (O43)
  myProfile: "/organiser/profile",
  editProfile: "/organiser/profile/edit",
  followers: "/organiser/profile/followers",
  // verification (O28; O38–O41 are its states, O100–O103 the get-verified steps)
  verification: "/organiser/verification",
  // reviews of the organiser (O29, ?tab=consumers is O49) and the ones they write (O30, O48)
  reviews: "/organiser/reviews",
  writeReview: (taskId: string) => `/organiser/reviews/write/${segment(taskId)}`,
  reviewSubmitted: (taskId: string) => `/organiser/reviews/write/${segment(taskId)}/done`,
  // ranks of organisers and providers (O31)
  leaderboards: "/organiser/leaderboards",
  // conversations (O23; ?c=<conversation>, ?to=<provider> starts one) and community (O24),
  // one community and one thread (O25)
  messages: "/organiser/messages",
  community: "/organiser/community",
  communityPage: (communityId: string) => `/organiser/community/c/${segment(communityId)}`,
  thread: (threadId: string) => `/organiser/community/threads/${segment(threadId)}`,
  // account settings (O32); ?dialog= opens contact (O95), password (O96) or logout (O98)
  settings: "/organiser/settings",
  blockedUsers: "/organiser/settings/blocked",
  // the overview with a dialog open over it: postpone or cancel (O10, O53), confirm an announcement (O56)
  eventDialog: (eventId: string, dialog: "postpone" | "cancel" | "announce") =>
    `/organiser/events/${segment(eventId)}?dialog=${dialog}`,
  vendorTools: "/vendor",
  // a vendor's Stalls page (V14); ?tab=applications (V75) or invitations (V76, &invitation=<id>),
  // and ?dialog=apply (V74, &event=<id>) or report (V83). Vendors only: freelancers don't take stalls.
  vendorStalls: "/vendor/stalls",
  // the vendor's listing at one event where they have a stall (V15, V82); ?event=<id> picks the
  // event, ?dialog=add (V77) or ?dialog=edit&item=<id> opens an item. Vendors only.
  vendorListing: "/vendor/listing",
  vendorListingFor: (eventId: string, query?: Record<string, string>) =>
    `/vendor/listing?${new URLSearchParams({ event: eventId, ...query })}`,
  // an event as a vendor or freelancer sees it (V07, F07); ?tab= about, lineup, vendors or qa
  // (V88, F88, V89, F89). The public page stays at /events/<id>.
  vendorEvent: (eventId: string) => `/vendor/events/${segment(eventId)}`,
  // a vendor's or freelancer's work (Figma F47–F73, V08–V17). Booking requests (F47; ?tab= new,
  // quoted, accepted or declined) and one request (F08, F46, F49, F51–F53; ?dialog= accept F48,
  // decline F50 or brief F56), with its own-quote form (F09, F55)
  providerRequests: "/vendor/requests",
  providerRequest: (requestId: string) => `/vendor/requests/${segment(requestId)}`,
  sendQuote: (requestId: string) => `/vendor/requests/${segment(requestId)}/quote`,
  // job posts (F10; ?dialog=filters is F62, ?tab=applications is My applications F59), one post
  // (F57, F58, F60, F61) and applying to it (F11)
  providerJobs: "/vendor/jobs",
  providerJob: (jobId: string) => `/vendor/jobs/${segment(jobId)}`,
  applyToJob: (jobId: string) => `/vendor/jobs/${segment(jobId)}/apply`,
  // my bookings (F12; ?tab= upcoming, completed or cancelled), one booking (F13, F64, F66, F67,
  // F69, F73; ?dialog= cancel F63, received F68 or report F72) and proposing new terms (F65)
  providerBookings: "/vendor/bookings",
  providerBooking: (bookingId: string) => `/vendor/bookings/${segment(bookingId)}`,
  providerTerms: (bookingId: string) => `/vendor/bookings/${segment(bookingId)}/terms`,
  // the availability calendar (F17; ?month=2026-12, ?dialog=mark&from=&to= is F42)
  availability: "/vendor/availability",
  // the admin panel (Reshan's admin wireframe, A01–A31). Its log in is separate from the four
  // public roles' (no sign-up: admins are added by hand in Cognito).
  adminTools: "/admin",
  adminLogIn: "/admin/login",
  adminLogOut: "/admin/logout",
  adminNumbers: "/admin/numbers",
  // the verification queue (A10, A14); ?tab= waiting, approved or rejected; ?role= one role
  adminVerification: "/admin/verification",
  // one request (A11, A15); ?dialog= approve (A13) or reject (A12)
  adminVerificationRequest: (requestId: string) => `/admin/verification/${segment(requestId)}`,
  // the reports queue (A20, A26); ?tab= open, mine or closed; ?type= one kind
  adminReports: "/admin/reports",
  // one report (A21, A22); ?dialog= ban (A25) or unpublish (A23)
  adminReport: (reportId: string) => `/admin/reports/${segment(reportId)}`,
  // the support inbox (A30, A31); ?c= opens a chat, ?tab= open, waiting or solved
  adminSupport: "/admin/support",
  adminSupportChat: (chatId: string) => `/admin/support?c=${encodeURIComponent(chatId)}`,

  // Vendors and freelancers share one tools area at /vendor (Figma vendor V… and freelancer F…
  // files; freelancers don't see stalls). Don't add /vendor/login, /signup, /setup, /verify,
  // /verification, /reset-password or /home: the auth screens use those (app/(auth)/[role]), so
  // verification lives at /vendor/verify-business.
  vendorArea: {
    // booking requests (V47, V08), sending a quote (V09) and a request just accepted (V49)
    requests: "/vendor/requests",
    request: (id: string) => `/vendor/requests/${segment(id)}`,
    quote: (id: string) => `/vendor/requests/${segment(id)}/quote`,
    accepted: (id: string) => `/vendor/requests/${segment(id)}/accepted`,
    // an organiser as providers see them (V54)
    organiser: (id: string) => `/vendor/organisers/${segment(id)}`,
    // job posts (V10, V57), applying (V11, V58) and the quotes sent (V59–V61)
    jobs: "/vendor/jobs",
    job: (id: string) => `/vendor/jobs/${segment(id)}`,
    apply: (id: string) => `/vendor/jobs/${segment(id)}/apply`,
    applied: (id: string) => `/vendor/jobs/${segment(id)}/sent`,
    applications: "/vendor/applications",
    application: (id: string) => `/vendor/applications/${segment(id)}`,
    // bookings (V12, V13) and proposing new terms (V65)
    bookings: "/vendor/bookings",
    booking: (id: string) => `/vendor/bookings/${segment(id)}`,
    changeTerms: (id: string) => `/vendor/bookings/${segment(id)}/terms`,
    // stalls (V14; applying V74 and an invitation V76 open as dialogs), the listing for one (V15,
    // V77, V82) and the venue map (V81); vendors only
    stalls: "/vendor/stalls",
    applyForStall: (id: string) => `/vendor/stalls?dialog=apply&stall=${segment(id)}`,
    listing: "/vendor/listing",
    venueMap: "/vendor/listing/map",
    availability: "/vendor/availability",
    // payments (V21), a receipt (V70), the payment account (V71) and paying a stall fee (V78–V80)
    payments: "/vendor/payments",
    receipt: (id: string) => `/vendor/payments/receipts/${segment(id)}`,
    connect: "/vendor/payments/connect",
    payStall: (id: string) => `/vendor/payments/stall/${segment(id)}`,
    stallPaid: (id: string) => `/vendor/payments/stall/${segment(id)}/done`,
    stallPayFailed: (id: string) => `/vendor/payments/stall/${segment(id)}/failed`,
    verification: "/vendor/verify-business",
    // reviews and rank (V19), the leaderboard (V40) and reviewing an organiser (V20, V98)
    reviews: "/vendor/reviews",
    leaderboard: "/vendor/reviews/leaderboard",
    reviewOrganiser: (id: string) => `/vendor/reviews/write/${segment(id)}`,
    reviewSent: (id: string) => `/vendor/reviews/write/${segment(id)}/done`,
    // the provider's profile (V16, V36), editing it (V35) and the organiser's view of it (V39)
    profile: "/vendor/profile",
    editProfile: "/vendor/profile/edit",
    profilePreview: "/vendor/profile/preview",
    // an event as providers see it (V07, V88, V89)
    event: (id: string) => `/vendor/events/${segment(id)}`,
    messages: "/vendor/messages",
    community: "/vendor/community",
    communities: "/vendor/community/browse",
    thread: (id: string) => `/vendor/community/threads/${segment(id)}`,
    board: (id: string) => `/vendor/community/boards/${segment(id)}`,
    settings: "/vendor/settings",
    blocked: "/vendor/settings/blocked",
  },

  // Attendees' own pages, at /attendee (Figma attendee C… file). Like vendorArea, don't add
  // /attendee/login, /signup, /setup, /verify, /verification, /reset-password or /home: the auth
  // screens use those (app/(auth)/[role]). /attendee itself is the auth redirect, so there's no page.tsx.
  attendeeArea: {
    // events marked Going or Interested (C09); ?tab=interested is C42, ?tab=past is C43
    myEvents: "/attendee/my-events",
    // the attendee's own profile (C10; ?tab=past is C73), who they follow (C74) and editing it (C63)
    profile: "/attendee/profile",
    profilePast: "/attendee/profile?tab=past",
    following: "/attendee/profile/following",
    editProfile: "/attendee/profile/edit",
    // settings (C11); ?dialog= opens contact (C71), password (C72), data (C65), delete (C66) or
    // logout (C67). Blocked accounts (C68), my reports (C69) and help (C60) are pages.
    settings: "/attendee/settings",
    blocked: "/attendee/settings/blocked",
    reports: "/attendee/settings/reports",
    help: "/attendee/help",
    // friends, requests and people you may know (C13), and one person's profile (C56; ?tab=past
    // or ?tab=friends; ?dialog=block is C59, ?dialog=report is C58)
    friends: "/attendee/friends",
    friend: (personId: string) => `/attendee/friends/${segment(personId)}`,
    // chats with friends, event group chats and organisers (C14, C52, C53); ?c= opens one, ?to=
    // starts one with a friend, ?dialog=invite is C54 and ?dialog=menu is C55
    messages: "/attendee/messages",
    // reviews written and waiting (C47; ?tab=waiting), writing one (C16) and the thank-you (C44)
    reviews: "/attendee/reviews",
    writeReview: (eventId: string) => `/attendee/reviews/write/${segment(eventId)}`,
    reviewPosted: (eventId: string) => `/attendee/reviews/write/${segment(eventId)}/done`,
    // Forums: event boards (C12; ?dialog=new is C51) and one thread (C48)
    community: "/attendee/community",
    thread: (threadId: string) => `/attendee/community/threads/${segment(threadId)}`,
    // an event (C07; ?tab= picks about, know, lineup, stalls, qa or board; ?dialog= opens going
    // (C38), share (C80), calendar (C37), tickets (C41), ask (C36), album (C79) or report (C58)),
    // its venue map (C08; ?pin= selects one) and one stall (C35)
    event: (eventId: string) => `/attendee/events/${segment(eventId)}`,
    venueMap: (eventId: string) => `/attendee/events/${segment(eventId)}/map`,
    stall: (eventId: string, stallId: string) => `/attendee/events/${segment(eventId)}/stalls/${segment(stallId)}`,
    // an organiser (C22; ?tab= picks posts, past or reviews), the leaderboards (C27; ?board=vendors)
    // and the interests that shape the feed (C29). Explore (C06) is the shared /search.
    organiser: (organiserId: string) => `/attendee/organisers/${segment(organiserId)}`,
    leaderboards: "/attendee/leaderboards",
    interests: "/attendee/interests",
  },

  // public: anyone, even without logging in
  // every upcoming public event (SP-16), and one event's page (SP-14)
  events: "/events",
  event: (eventId: string) => `/events/${segment(eventId)}`,
  organiser: (organiserId: string) => `/organisers/${segment(organiserId)}`,
  vendor: (vendorId: string) => `/vendors/${segment(vendorId)}`,
  freelancer: (freelancerId: string) => `/freelancers/${segment(freelancerId)}`,
} as const;
