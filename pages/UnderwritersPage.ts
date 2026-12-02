import { expect } from '@playwright/test';
import type { Page, Locator } from '@playwright/test';
import path from 'node:path';

import { SelfHealingActions } from '../utils/SelfHealingActions.js';
import type { LocatorConfig } from '../utils/LocatorConfig.js';

export interface UnderwriterDetails {
    companyName?: string;
    email?: string;
    phone?: string;
    website?: string;
    registrationNumber?: string;
    gst?: string;
    licenseNumber?: string;
    description?: string;

    address?: string;
    city?: string;
    state?: string;
    country?: string;
    pincode?: string;

    accountHolderName?: string;
    accountNumber?: string;
    bankCode?: string;
    branchName?: string;

    premiumRateBases?: string;
    useRatingTable?: string;

    underwriterApiUrl?: string;
    underwriterApiKey?: string;

    // Payment Confirmation
    paymentConfirmationMethod?: string;
    paymentConfirmationDate?: string;
    paymentConfirmationApiUrl?: string;

    // Claims Integration
    claimsMethod?: string;
    claimsEmail?: string;

    // Premium Rating
    premiumRatingMethod?: string;
    premiumRatingApiUrl?: string;
    premiumRatingTimeout?: string;
    premiumRatingFallback?: boolean;

    // Terminations
    terminationNotificationMethod?: string;
    refundPaymentMethod?: string;
    terminationEmail?: string;

    // Legacy endorsement fields retained for compatibility
    endorsementSubmissionMethod?: string;
    endorsementEmail?: string;
    endorsementApiUrl?: string;
}

export class UnderwritersPage {
    private page: Page;
    private actions: SelfHealingActions;

    private currentUnderwriterIdentifier = '';
    private originalCompanyName = '';
    private cancelledCompanyName = '';

    private selectedStatusFilter: 'Active' | 'Inactive' | '' = '';

    constructor(page: Page) {
        this.page = page;
        this.actions = new SelfHealingActions(page);
    }

    // --------------------------------------------------
    // COMMON HELPERS
    // --------------------------------------------------

    private async getElement(
        key: string,
        primary: LocatorConfig,
        fallbacks: LocatorConfig[] = []
    ): Promise<Locator> {

        if (primary.type === 'css') {
            const directLocator = this.page.locator(primary.value);

            if (
                await directLocator.count().catch(() => 0) > 0 &&
                await directLocator.first().isVisible().catch(() => false)
            ) {
                return directLocator.first();
            }
        }

        for (const fallback of fallbacks) {
            let locator: Locator | undefined;

            if (fallback.type === 'css') {
                locator = this.page.locator(fallback.value);
            }

            if (fallback.type === 'placeholder') {
                locator = this.page.getByPlaceholder(
                    fallback.value,
                    { exact: true }
                );
            }

            if (
                locator &&
                await locator.count().catch(() => 0) > 0 &&
                await locator.first().isVisible().catch(() => false)
            ) {
                return locator.first();
            }
        }

        return await this.actions.getLocator(
            key,
            primary,
            fallbacks
        );
    }

    private getButton(name: string): Locator {
        return this.page.getByRole('button', {
            name,
            exact: true
        });
    }

    private async getTextbox(
        id: string,
        placeholder: string
    ): Promise<Locator> {

        const directLocator = this.page.locator(`#${id}`);

        if (
            await directLocator.count().catch(() => 0) > 0 &&
            await directLocator.first().isVisible().catch(() => false)
        ) {
            return directLocator.first();
        }

        console.log(`Direct ID locator not available: #${id}`);

        const placeholderLocator = this.page.getByPlaceholder(
            placeholder,
            { exact: true }
        );

        if (
            await placeholderLocator.count().catch(() => 0) > 0 &&
            await placeholderLocator.first().isVisible().catch(() => false)
        ) {
            return placeholderLocator.first();
        }

        console.log(`Trying Self-Healing locator for: ${id}`);

        return await this.getElement(
            id,
            { type: 'css', value: `#${id}` },
            [{ type: 'placeholder', value: placeholder }]
        );
    }

    private async scrollToElement(locator: Locator): Promise<void> {
        await locator.waitFor({
            state: 'attached',
            timeout: 15000
        });

        await locator.scrollIntoViewIfNeeded();
    }

    private async fillField(
        id: string,
        placeholder: string,
        value?: string
    ): Promise<void> {

        if (value === undefined || value === '') {
            return;
        }

        const field = await this.getTextbox(id, placeholder);

        await field.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await field.scrollIntoViewIfNeeded();
        await field.fill(value);

        console.log(`${id} entered successfully`);
    }

    private async selectCountry(country: string): Promise<void> {

        // Locate the actual Address Country dropdown, not the phone country code
        const countryButton = this.page.locator(
            'label[for="country"] + button[role="combobox"]'
        );

        await countryButton.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await countryButton.click();

        // Search for the required country
        const searchBox = this.page.getByPlaceholder(
            'Type to search countries...'
        );

        await searchBox.waitFor({
            state: 'visible',
            timeout: 10000
        });

        await searchBox.fill(country);

        // Select the exact country
        const countryOption = this.page.getByRole('option', {
            name: country,
            exact: true
        });

        await countryOption.waitFor({
            state: 'visible',
            timeout: 10000
        });

        await countryOption.click();

        // Verify selected country
        await expect(countryButton).toContainText(country, {
            timeout: 10000
        });

        console.log(`Country selected successfully: ${country}`);
    }

    private async clickAndWait(
        locator: Locator,
        description: string
    ): Promise<void> {

        await locator.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await this.scrollToElement(locator);
        await locator.click();

        console.log(`${description} clicked`);
    }

    // --------------------------------------------------
    // NEW CONFIGURATION CARD HELPERS
    // --------------------------------------------------

    private getConfigurationCard(title: string): Locator {

        const heading = this.page.getByText(title, {
            exact: true
        });

        return heading.locator(
            'xpath=ancestor::div[contains(@class,"rounded-xl")][1]'
        );
    }

    private async selectConfigurationOption(
        cardTitle: string,
        value: string,
        comboboxIndex: number = 0
    ): Promise<void> {

        const card = this.getConfigurationCard(cardTitle);
        const dropdown = card.getByRole('combobox').nth(comboboxIndex);

        await dropdown.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await dropdown.click();

        const option = this.page.getByRole('option', {
            name: value,
            exact: true
        });

        await option.waitFor({
            state: 'visible',
            timeout: 10000
        });

        await option.click();

        console.log(`${cardTitle} option selected: ${value}`);
    }

    private async fillConfigurationInput(
        cardTitle: string,
        locatorSelector: string,
        value?: string
    ): Promise<void> {

        if (value === undefined || value === '') {
            return;
        }

        const card = this.getConfigurationCard(cardTitle);
        const input = card.locator(locatorSelector).first();

        await input.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await input.scrollIntoViewIfNeeded();
        await input.fill(value);

        console.log(`${cardTitle} configuration entered`);
    }

    private async saveConfigurationCard(
        cardTitle: string
    ): Promise<void> {

        const card = this.getConfigurationCard(cardTitle);
        const saveButton = card.getByRole('button', {
            name: 'Save',
            exact: true
        });

        await this.clickAndWait(saveButton, `${cardTitle} Save`);

        console.log(`${cardTitle} saved successfully`);
    }

    // --------------------------------------------------
    // FILTER PANEL HELPER
    // --------------------------------------------------

    private async ensureFiltersOpen(): Promise<void> {

        const emailById = this.page.locator('#filter-email');
        const companyById = this.page.locator('#filter-companyName');
        const statusById = this.page.locator('#filter-status');
        const updatedAtById = this.page.locator('#filter-updatedAt');

        const emailByRole = this.page.getByRole('textbox', {
            name: 'Email'
        });

        const companyByRole = this.page.getByRole('textbox', {
            name: 'Company Name'
        });

        const emailVisible =
            await emailById.isVisible().catch(() => false) ||
            await emailByRole.isVisible().catch(() => false);

        const companyVisible =
            await companyById.isVisible().catch(() => false) ||
            await companyByRole.isVisible().catch(() => false);

        const statusVisible =
            await statusById.isVisible().catch(() => false);

        const updatedAtVisible =
            await updatedAtById.isVisible().catch(() => false);

        const filtersAlreadyOpen =
            emailVisible ||
            companyVisible ||
            statusVisible ||
            updatedAtVisible;

        if (filtersAlreadyOpen) {
            console.log('Filter panel is already open');
            return;
        }

        console.log(
            'Filter panel is not currently visible. Trying to open it.'
        );

        const filterOptionsButton = this.page.getByRole('button', {
            name: 'Filter options',
            exact: true
        });

        const buttonCount = await filterOptionsButton.count();

        if (buttonCount === 0) {

            console.log('\n========== FILTER DEBUG DETAILS ==========');
            console.log('Current URL:', this.page.url());

            const visibleButtons = await this.page.locator('button').evaluateAll(
                buttons => buttons
                    .filter(button => {
                        const element = button as HTMLElement;
                        return element.offsetWidth > 0 &&
                            element.offsetHeight > 0;
                    })
                    .map(button => ({
                        text: button.textContent?.trim(),
                        ariaLabel: button.getAttribute('aria-label'),
                        title: button.getAttribute('title')
                    }))
            );

            console.log('Visible buttons:', visibleButtons);

            const inputs = await this.page.locator('input, select').evaluateAll(
                elements => elements.map(element => ({
                    tag: element.tagName,
                    id: element.id,
                    placeholder: element.getAttribute('placeholder'),
                    type: element.getAttribute('type'),
                    visible: (element as HTMLElement).offsetWidth > 0
                }))
            );

            console.log('Input elements:', inputs);
            console.log('========== END FILTER DEBUG ==========\n');

            throw new Error(
                'Filter panel and Filter options button are unavailable. ' +
                `Current URL: ${this.page.url()}`
            );
        }

        const buttonVisible = await filterOptionsButton
            .first()
            .isVisible()
            .catch(() => false);

        if (!buttonVisible) {
            throw new Error(
                'The Filter options button exists but is not visible. ' +
                'Unable to open the filter panel.'
            );
        }

        await filterOptionsButton.first().click();

        await expect.poll(
            async () => {
                return (
                    await emailById.isVisible().catch(() => false) ||
                    await emailByRole.isVisible().catch(() => false) ||
                    await companyById.isVisible().catch(() => false) ||
                    await companyByRole.isVisible().catch(() => false) ||
                    await statusById.isVisible().catch(() => false) ||
                    await updatedAtById.isVisible().catch(() => false)
                );
            },
            {
                timeout: 10000,
                message:
                    'Filter panel did not become visible after clicking Filter options'
            }
        ).toBe(true);

        console.log('Filter panel opened successfully');

        await this.page.waitForTimeout(1000);

        console.log('\n========== FILTER PANEL DIAGNOSTICS ==========');

        console.log(
            'Current URL:',
            this.page.url()
        );

        console.log(
            'Visible inputs:',
            await this.page.locator('input:visible').evaluateAll(elements =>
                elements.map(element => ({
                    id: (element as HTMLInputElement).id,
                    name: (element as HTMLInputElement).name,
                    placeholder: (element as HTMLInputElement).placeholder,
                    type: (element as HTMLInputElement).type
                }))
            )
        );

        console.log(
            'Visible selects:',
            await this.page.locator('select:visible').evaluateAll(elements =>
                elements.map(element => ({
                    id: (element as HTMLSelectElement).id,
                    name: (element as HTMLSelectElement).name,
                    options: Array.from(
                        (element as HTMLSelectElement).options
                    ).map(option => option.text)
                }))
            )
        );

        console.log(
            'Visible buttons:',
            await this.page.locator('button:visible').allTextContents()
        );

        console.log(
            'Visible comboboxes:',
            await this.page.getByRole('combobox').evaluateAll(elements =>
                elements.map(element => ({
                    id: (element as HTMLElement).id,
                    text: element.textContent?.trim(),
                    ariaLabel: element.getAttribute('aria-label')
                }))
            )
        );

        console.log('==============================================\n');
    }

    // --------------------------------------------------
    // FILTER VERIFICATION HELPERS
    // --------------------------------------------------

    private async verifySelectedStatus(rows: Locator): Promise<void> {

        if (!this.selectedStatusFilter) {
            return;
        }

        const rowCount = await rows.count();

        if (rowCount === 0) {
            throw new Error(
                'No underwriter rows found for status verification'
            );
        }

        for (let index = 0; index < rowCount; index++) {

            const statusCell = rows.nth(index).locator('td').nth(2);

            await expect(statusCell).toHaveText(
                this.selectedStatusFilter,
                { timeout: 15000 }
            );
        }

        console.log(
            `All displayed underwriters have ${this.selectedStatusFilter} status`
        );
    }

    private getExpectedDisplayDate(date: string): string {

        const [day, month, year] = date.split('/');

        if (!day || !month || !year) {
            throw new Error(
                `Invalid date format: ${date}. Expected DD/MM/YYYY`
            );
        }

        return new Date(
            Date.UTC(Number(year), Number(month) - 1, Number(day))
        ).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            timeZone: 'UTC'
        });
    }

    // --------------------------------------------------
    // POSO NAVIGATION
    // --------------------------------------------------

    async navigateToUnderwriters(): Promise<void> {

        console.log('Navigating to POSO Underwriters');

        const baseUrl = process.env.POSO_URL;

        if (!baseUrl) {
            throw new Error('POSO_URL is missing in the .env file');
        }

        if (!this.page.url().startsWith(baseUrl)) {
            await this.page.goto(baseUrl, {
                waitUntil: 'domcontentloaded',
                timeout: 60000
            });
        }

        const administration = this.page.getByRole('button', {
            name: 'Administration'
        });

        await administration.waitFor({
            state: 'visible',
            timeout: 20000
        });

        const isExpanded = await administration.getAttribute('aria-expanded');

        if (isExpanded !== 'true') {
            await administration.click();
        }

        const underwritersMenu = this.page.getByText(
            'Underwriters',
            { exact: true }
        ).last();

        await underwritersMenu.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await underwritersMenu.click();

        await this.page.waitForLoadState('domcontentloaded').catch(() => { });

        console.log('POSO Underwriters page opened');
    }

    async verifyUnderwritersPageDisplayed(): Promise<void> {
        await expect(this.getButton('New Underwriter')).toBeVisible({
            timeout: 15000
        });
    }

    async verifyUnderwritersListDisplayed(): Promise<void> {
        await expect(this.getTable()).toBeVisible({
            timeout: 15000
        });
    }

    async clickNewUnderwriter(): Promise<void> {

        await this.clickAndWait(
            this.getButton('New Underwriter'),
            'New Underwriter'
        );

        await this.page.locator('#company-name').waitFor({
            state: 'visible',
            timeout: 15000
        });

        console.log('New Underwriter form opened successfully');
    }

    async selectNewUnderwriter(): Promise<void> {
        await this.clickNewUnderwriter();
    }

    // --------------------------------------------------
    // COMPANY DETAILS
    // --------------------------------------------------

    async fillCompanyDetails(details: UnderwriterDetails): Promise<void> {

        await this.fillField('company-name', 'Enter company name', details.companyName);
        await this.fillField('email', 'Enter email address', details.email);
        await this.fillField('phone', 'Enter phone number', details.phone);
        await this.fillField('website', 'Enter website URL', details.website);
        await this.fillField('registration-number', 'Enter registration number', details.registrationNumber);
        await this.fillField('gst', 'Enter tax number', details.gst);
        await this.fillField('license-number', 'Enter license number', details.licenseNumber);
        await this.fillField('description', 'Enter company description', details.description);

        console.log('Company details entered');
    }

    // --------------------------------------------------
    // ADDRESS DETAILS
    // --------------------------------------------------

    async fillAddressDetails(details: UnderwriterDetails): Promise<void> {
        await this.fillField('address', 'Enter address', details.address);
        await this.fillField('city', 'Enter city', details.city);
        await this.fillField('state', 'Enter state', details.state);

        if (details.country) {
            await this.selectCountry(details.country);
        }

        await this.fillField('pincode', 'Enter postal code', details.pincode);

        console.log('Address details entered');
    }

    // --------------------------------------------------
    // BANK DETAILS
    // --------------------------------------------------

    async fillBankDetails(details: UnderwriterDetails): Promise<void> {

        await this.fillField('accountHolderName', 'Enter account holder name', details.accountHolderName);
        await this.fillField('accountNumber', 'Enter account number', details.accountNumber);
        await this.fillField('bankCode', 'Enter branch code', details.bankCode);
        await this.fillField('branchName', 'Enter branch name', details.branchName);

        console.log('Bank details entered');
    }

    // --------------------------------------------------
    // PREMIUM RATE BASIS
    // --------------------------------------------------

    async selectPremiumRateBasis(value: string): Promise<void> {

        const dropdown = await this.getElement(
            'premium-rate-basis',
            { type: 'css', value: '#premiumRateBases' }
        );

        await this.scrollToElement(dropdown);
        await dropdown.selectOption(value);

        console.log(`Premium Rate Basis selected: ${value}`);
    }

    // --------------------------------------------------
    // CONNECT TO RATE TABLE
    // --------------------------------------------------

    async selectRatingTable(value: string): Promise<void> {
        const dropdown = await this.getElement(
            'rating-table',
            { type: 'css', value: '#useRatingTable' }
        );

        await this.scrollToElement(dropdown);
        await dropdown.selectOption({ label: value });

        console.log(`Connect to Rate Table selected: ${value}`);
    }
    // --------------------------------------------------
    // API CONFIGURATION
    // --------------------------------------------------

    async configureApiAvailable(enabled: boolean): Promise<void> {

        const checkbox = await this.getElement(
            'api-available',
            { type: 'css', value: '#isApiEnable' }
        );

        await this.scrollToElement(checkbox);

        if (enabled && !await checkbox.isChecked()) {
            await checkbox.check();
        } else if (!enabled && await checkbox.isChecked()) {
            await checkbox.uncheck();
        }

        console.log(`API Available: ${enabled}`);
    }

    async fillApiDetails(details: UnderwriterDetails): Promise<void> {

        await this.fillField(
            'underwriterApiUrl',
            'https://insurer-api.example.com/webhook',
            details.underwriterApiUrl
        );

        await this.fillField(
            'underwriterApiKey',
            'Enter API key',
            details.underwriterApiKey
        );

        console.log('API details entered');
    }

    // --------------------------------------------------
    // LEGACY ENDORSEMENT CONFIGURATION
    // Retained for compatibility with existing step definitions.
    // Not used by the updated optional configuration flow.
    // --------------------------------------------------

    async selectSubmissionMethod(value: string): Promise<void> {

        const dropdown = await this.getElement(
            'endorsement-submission-method',
            { type: 'css', value: '#endorsementSubmissionMethod' }
        );

        await this.scrollToElement(dropdown);
        await dropdown.click();

        const option = this.page.getByText(value, { exact: true }).last();

        await option.waitFor({
            state: 'visible',
            timeout: 10000
        });

        await option.click();

        console.log(`Submission Method selected: ${value}`);
    }

    async fillEndorsementDetails(details: UnderwriterDetails): Promise<void> {

        await this.fillField(
            'endorsementEmail',
            'endorsements@insurer.example.com',
            details.endorsementEmail
        );

        await this.fillField(
            'endorsementApiUrl',
            'https://insurer-api.example.com/endorsements',
            details.endorsementApiUrl
        );

        console.log('Endorsement details entered');
    }

    // --------------------------------------------------
    // PAYMENT CONFIRMATION CONFIGURATION
    // --------------------------------------------------

    async configurePaymentConfirmation(
        details: UnderwriterDetails
    ): Promise<void> {

        const cardTitle = 'Payment Confirmation to Insurer';

        if (details.paymentConfirmationMethod) {
            await this.selectConfigurationOption(
                cardTitle,
                details.paymentConfirmationMethod
            );
        }

        if (details.paymentConfirmationApiUrl) {
            await this.fillConfigurationInput(
                cardTitle,
                'input[placeholder="https://..."]',
                details.paymentConfirmationApiUrl
            );
        }

        if (
            details.paymentConfirmationMethod ||
            details.paymentConfirmationApiUrl
        ) {
            await this.saveConfigurationCard(cardTitle);
        }
    }

    // --------------------------------------------------
    // CLAIMS INTEGRATION
    // --------------------------------------------------

    async configureClaimsIntegration(
        details: UnderwriterDetails
    ): Promise<void> {

        const cardTitle = 'Claims Integration';

        if (details.claimsMethod) {
            await this.selectConfigurationOption(
                cardTitle,
                details.claimsMethod
            );
        }

        if (details.claimsEmail) {
            await this.fillConfigurationInput(
                cardTitle,
                'input[type="email"]',
                details.claimsEmail
            );
        }

        if (details.claimsMethod || details.claimsEmail) {
            await this.saveConfigurationCard(cardTitle);
        }
    }

    // --------------------------------------------------
    // PREMIUM RATING CONFIGURATION
    // --------------------------------------------------

    async configurePremiumRating(
        details: UnderwriterDetails
    ): Promise<void> {

        const cardTitle = 'Premium Rating';

        if (details.premiumRatingMethod) {
            await this.selectConfigurationOption(
                cardTitle,
                details.premiumRatingMethod
            );
        }

        if (details.premiumRatingApiUrl) {
            await this.fillConfigurationInput(
                cardTitle,
                'input[placeholder="https://..."]',
                details.premiumRatingApiUrl
            );
        }

        if (details.premiumRatingTimeout) {
            await this.fillConfigurationInput(
                cardTitle,
                'input[type="number"]',
                details.premiumRatingTimeout
            );
        }

        if (details.premiumRatingFallback !== undefined) {

            const card = this.getConfigurationCard(cardTitle);
            const fallbackSwitch = card.getByRole('switch').first();

            await fallbackSwitch.waitFor({
                state: 'visible',
                timeout: 15000
            });

            const currentState =
                await fallbackSwitch.getAttribute('aria-checked') === 'true';

            if (
                details.premiumRatingFallback &&
                !currentState
            ) {
                await fallbackSwitch.click();
            } else if (
                !details.premiumRatingFallback &&
                currentState
            ) {
                await fallbackSwitch.click();
            }

            console.log(
                `Premium Rating fallback set to: ${details.premiumRatingFallback}`
            );
        }

        if (
            details.premiumRatingMethod ||
            details.premiumRatingApiUrl ||
            details.premiumRatingTimeout ||
            details.premiumRatingFallback !== undefined
        ) {
            await this.saveConfigurationCard(cardTitle);
        }
    }

    // --------------------------------------------------
    // TERMINATIONS CONFIGURATION
    // --------------------------------------------------

    async configureTerminations(
        details: UnderwriterDetails
    ): Promise<void> {

        const cardTitle = 'Terminations';

        if (details.terminationNotificationMethod) {
            await this.selectConfigurationOption(
                cardTitle,
                details.terminationNotificationMethod,
                0
            );
        }

        if (details.refundPaymentMethod) {
            await this.selectConfigurationOption(
                cardTitle,
                details.refundPaymentMethod,
                1
            );
        }

        if (details.terminationEmail) {
            await this.fillConfigurationInput(
                cardTitle,
                'input[type="email"]',
                details.terminationEmail
            );
        }

        if (
            details.terminationNotificationMethod ||
            details.refundPaymentMethod ||
            details.terminationEmail
        ) {
            await this.saveConfigurationCard(cardTitle);
        }
    }

    // --------------------------------------------------
    // NEW OPTIONAL CONFIGURATION FLOW
    // --------------------------------------------------

    async configureOptionalUnderwriterDetails(
        details: UnderwriterDetails
    ): Promise<void> {

        await this.configurePaymentConfirmation(details);
        await this.configureClaimsIntegration(details);
        await this.configurePremiumRating(details);
        await this.configureTerminations(details);
    }

    // --------------------------------------------------
    // COMPLETE FORM
    // --------------------------------------------------

    async fillDetails(details: UnderwriterDetails): Promise<void> {

        await this.fillCompanyDetails(details);
        await this.fillAddressDetails(details);
        await this.fillBankDetails(details);

        if (details.premiumRateBases) {
            await this.selectPremiumRateBasis(details.premiumRateBases);
        }

        if (details.useRatingTable) {
            await this.selectRatingTable(details.useRatingTable);
        }

        if (details.underwriterApiUrl || details.underwriterApiKey) {
            await this.configureApiAvailable(true);
            await this.fillApiDetails(details);
        }

        await this.configureOptionalUnderwriterDetails(details);
    }

    async enterUnderwriterDetails(details: UnderwriterDetails): Promise<void> {
        await this.fillDetails(details);
    }

    async updateUnderwriterDetails(details: UnderwriterDetails): Promise<void> {
        await this.fillCompanyDetails(details);
        await this.fillAddressDetails(details);

        console.log('Selected underwriter details updated');
    }

    async enterOptionalUnderwriterDetails(
        details: UnderwriterDetails
    ): Promise<void> {

        if (details.premiumRateBases) {
            await this.selectPremiumRateBasis(details.premiumRateBases);
        }

        if (details.useRatingTable) {
            await this.selectRatingTable(details.useRatingTable);
        }

        if (details.underwriterApiUrl || details.underwriterApiKey) {
            await this.configureApiAvailable(true);
            await this.fillApiDetails(details);
        }

        await this.configureOptionalUnderwriterDetails(details);
    }

    // --------------------------------------------------
    // LOGO UPLOAD
    // --------------------------------------------------

    async uploadCompanyLogo(filePath?: string): Promise<void> {

        const logoPath = filePath || process.env.UNDERWRITER_LOGO_PATH;

        if (!logoPath) {
            throw new Error('UNDERWRITER_LOGO_PATH is missing in .env');
        }

        const absolutePath = path.resolve(logoPath);

        const uploadInput = await this.getElement(
            'company-logo-upload',
            { type: 'css', value: '#logo-upload' }
        );

        await uploadInput.setInputFiles(absolutePath);

        console.log('Company logo uploaded');
    }

    // --------------------------------------------------
    // CREATE / SAVE UNDERWRITER
    // --------------------------------------------------

    async createUnderwriter(details: UnderwriterDetails): Promise<void> {
        await this.fillDetails(details);
        await this.saveUnderwriter();
    }

    async saveUnderwriter(): Promise<void> {
        await this.clickAndWait(
            this.getButton('Create Underwriter'),
            'Create Underwriter'
        );
    }

    async updateUnderwriter(): Promise<void> {
        await this.clickAndWait(
            this.getButton('Update Underwriter'),
            'Update Underwriter'
        );
    }

    async saveUnderwriterChanges(): Promise<void> {
        await this.updateUnderwriter();
    }

    async verifyUnderwriterCreatedSuccessfully(identifier: string): Promise<void> {
        await this.verifyUnderwriterDisplayed(identifier);
    }

    // --------------------------------------------------
    // CANCEL FORM / CANCEL EDIT
    // --------------------------------------------------

    async cancelUnderwriterForm(): Promise<void> {
        await this.clickAndWait(this.getButton('Cancel'), 'Cancel');
    }

    async changeCompanyName(companyName: string): Promise<void> {

        const companyNameField = await this.getTextbox(
            'company-name',
            'Enter company name'
        );

        this.originalCompanyName = (
            await companyNameField.inputValue()
        ).trim();

        this.cancelledCompanyName = companyName;

        await companyNameField.fill(companyName);

        console.log(`Temporary company name entered: ${companyName}`);
    }

    async cancelUnderwriterChanges(): Promise<void> {
        await this.cancelUnderwriterForm();
    }

    async verifyOriginalUnderwriterDetailsUnchanged(): Promise<void> {

        if (!this.originalCompanyName) {
            throw new Error(
                'Original company name was not captured before editing'
            );
        }

        const row = this.getUnderwriterRow(this.originalCompanyName);

        await expect(row.first()).toBeVisible({ timeout: 15000 });

        if (this.cancelledCompanyName) {
            await expect(
                this.getUnderwriterRow(this.cancelledCompanyName)
            ).toHaveCount(0);
        }

        console.log('Original underwriter details remain unchanged');
    }

    async verifyCreateFormDisplayed(): Promise<void> {
        await expect(this.getButton('Create Underwriter')).toBeVisible();
    }

    async verifyUpdateFormDisplayed(): Promise<void> {

        const updateButton = this.page.locator(
            'button[type="submit"]'
        ).filter({
            hasText: 'Update Underwriter'
        });

        await expect(updateButton).toBeVisible({
            timeout: 15000
        });

        await expect(
            this.page.locator('#company-name')
        ).toBeVisible({
            timeout: 15000
        });

        console.log('Update Underwriter form opened successfully');
    }

    // --------------------------------------------------
    // SEARCH
    // --------------------------------------------------

    async openSearch(): Promise<void> {

        const searchInput = this.page.getByPlaceholder('Search...', {
            exact: true
        });

        if (await searchInput.isVisible().catch(() => false)) {
            return;
        }

        await this.page.getByRole('button', {
            name: 'Search items'
        }).click();

        await searchInput.waitFor({
            state: 'visible',
            timeout: 10000
        });
    }

    async searchUnderwriter(searchText: string): Promise<void> {

        await this.openSearch();

        const searchInput = this.page.getByPlaceholder('Search...', {
            exact: true
        });

        await searchInput.fill(searchText);
        await this.page.waitForTimeout(1000);

        this.currentUnderwriterIdentifier = searchText;

        console.log(`Searched for: ${searchText}`);
    }

    async searchExistingUnderwriter(searchText: string): Promise<void> {
        await this.searchUnderwriter(searchText);
    }

    async clearSearch(): Promise<void> {

        const searchInput = this.page.getByPlaceholder('Search...', {
            exact: true
        });

        if (await searchInput.isVisible().catch(() => false)) {
            await searchInput.clear();
            await this.page.waitForTimeout(500);
        }
    }

    async verifyMatchingRecordsDisplayed(identifier: string): Promise<void> {
        await this.verifyUnderwriterDisplayed(identifier);
    }

    async verifyNoMatchingRecords(identifier: string): Promise<void> {
        await expect(this.getUnderwriterRow(identifier)).toHaveCount(0);
    }

    // --------------------------------------------------
    // FILTERS
    // --------------------------------------------------

    async filterByStatus(status: 'Active' | 'Inactive'): Promise<void> {

        await this.ensureFiltersOpen();

        const listUrl = this.page.url();

        if (!listUrl.includes('/screens/underwriters')) {
            throw new Error(
                'Cannot apply the status filter because the browser is not ' +
                `on the Underwriters list page. Current URL: ${listUrl}`
            );
        }

        // Status is a combobox without an ID.
        const statusDropdown = this.page.getByRole('combobox');

        await statusDropdown.waitFor({
            state: 'visible',
            timeout: 10000
        });

        console.log(
            'Current Status filter value:',
            (await statusDropdown.textContent())?.trim()
        );

        await statusDropdown.click();

        // Locate the requested dropdown option.
        const statusOption = this.page.getByRole('option', {
            name: status,
            exact: true
        });

        await statusOption.waitFor({
            state: 'visible',
            timeout: 10000
        });

        await statusOption.click();

        this.selectedStatusFilter = status;

        console.log(`Status filter applied: ${status}`);

        const currentUrl = this.page.url();

        if (!currentUrl.includes('/screens/underwriters')) {
            throw new Error(
                'The browser navigated away from the Underwriters list page. ' +
                `Current URL: ${currentUrl}`
            );
        }
    }

    async filterByCompanyName(companyName: string): Promise<void> {

        await this.ensureFiltersOpen();

        const companyFilter = await this.getElement(
            'filter-companyName',
            { type: 'css', value: '#filter-companyName' },
            [
                { type: 'placeholder', value: 'Search by company name' }
            ]
        );

        await companyFilter.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await companyFilter.fill(companyName);

        console.log(`Company Name filter applied: ${companyName}`);
    }

    async filterByEmail(email: string): Promise<void> {

        await this.ensureFiltersOpen();

        const emailFilter = await this.getElement(
            'filter-email',
            { type: 'css', value: '#filter-email' },
            [
                { type: 'placeholder', value: 'Search by email' }
            ]
        );

        await emailFilter.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await emailFilter.fill(email);

        console.log(`Email filter applied: ${email}`);
    }

    async filterByLastUpdatedDate(date: string): Promise<void> {

        await this.ensureFiltersOpen();

        const [day, month, year] = date.split('/');

        if (!day || !month || !year) {
            throw new Error(
                `Invalid date format: ${date}. Expected DD/MM/YYYY`
            );
        }

        const formattedDate =
            `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;

        // Open the visible date picker
        const datePicker = this.page.locator(
            '[role="button"][aria-label="Choose date"]'
        );

        await datePicker.click();

        const calendar = this.page.getByRole('dialog');

        await calendar.waitFor({
            state: 'visible',
            timeout: 10000
        });

        // Switch from month/year selection to day calendar
        const chooseDayButton = calendar.getByRole('button', {
            name: 'Choose day'
        });

        if (await chooseDayButton.isVisible()) {
            await chooseDayButton.click();
        }

        // Select the requested date using its unique data-day attribute
        const targetDate = calendar.locator(
            `[data-day="${formattedDate}"]`
        );

        await targetDate.waitFor({
            state: 'visible',
            timeout: 10000
        });

        await targetDate.click();

        console.log(`Last Updated filter selected: ${date}`);
    }
    async clearFilters(): Promise<void> {

        const clearButton = this.getButton('Clear filters');

        await clearButton.waitFor({
            state: 'visible',
            timeout: 10000
        });

        if (await clearButton.isEnabled()) {
            await clearButton.click();
        }

        this.selectedStatusFilter = '';

        console.log('Filters cleared');
    }

    async applyFilter(filterName: string, value: string): Promise<void> {

        const normalizedFilter = filterName.toLowerCase();

        if (
            normalizedFilter === 'email' ||
            normalizedFilter === 'email address'
        ) {
            await this.filterByEmail(value);

        } else if (normalizedFilter === 'company name') {
            await this.filterByCompanyName(value);

        } else {
            throw new Error(`Unsupported filter type: ${filterName}`);
        }

        this.currentUnderwriterIdentifier = value;
    }

    async verifyFilterResult(
        filterName: string,
        value: string
    ): Promise<void> {

        const normalizedFilter = filterName.toLowerCase();

        const rows = this.getTable().locator('tbody tr');

        if (
            normalizedFilter === 'email' ||
            normalizedFilter === 'email address'
        ) {

            const matchingRows = rows.filter({
                has: this.page.getByText(value, { exact: true })
            });

            await expect(matchingRows).toHaveCount(1, {
                timeout: 15000
            });

            await expect(
                matchingRows.getByText(value, { exact: true })
            ).toBeVisible();

            await this.verifySelectedStatus(matchingRows);

            console.log(`Verified exact email match: ${value}`);
            return;
        }

        if (normalizedFilter === 'company name') {

            await expect(rows.first()).toBeVisible({
                timeout: 15000
            });

            const matchingRows = rows.filter({
                has: this.page.getByText(value, { exact: false })
            });

            await expect(matchingRows.first()).toBeVisible({
                timeout: 15000
            });

            const rowCount = await rows.count();

            for (let index = 0; index < rowCount; index++) {

                const companyCell = rows.nth(index).locator('td').nth(0);

                await expect(companyCell).toContainText(value, {
                    timeout: 15000
                });
            }

            await this.verifySelectedStatus(rows);

            console.log(`Verified company name filter: ${value}`);
            return;
        }

        throw new Error(`Unsupported filter verification: ${filterName}`);
    }

    async verifyLastUpdatedFilterResult(date: string): Promise<void> {

        const [day, month, year] = date.split('/');

        if (!day || !month || !year) {
            throw new Error(
                `Invalid date format: ${date}. Expected DD/MM/YYYY`
            );
        }

        // Expected date format exactly as POSO displays in the table
        const expectedDisplayDate =
            `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;

        const rows = this.getTable().locator('tbody tr');

        // Wait until at least one record is displayed
        await expect.poll(
            async () => await rows.count(),
            {
                timeout: 15000,
                message: `Waiting for records matching Last Updated date ${expectedDisplayDate}`
            }
        ).toBeGreaterThan(0);

        const rowCount = await rows.count();

        console.log('\n========== LAST UPDATED FILTER DIAGNOSTICS ==========');

        console.log('Input date:', date);
        console.log('Expected display date:', expectedDisplayDate);
        console.log('Table row count:', rowCount);

        console.log(
            'Table headers:',
            await this.getTable().locator('thead th').allTextContents()
        );

        console.log(
            'Table rows:',
            await rows.evaluateAll(elements =>
                elements.map(row => ({
                    text: row.textContent?.trim(),
                    cells: Array.from(row.querySelectorAll('td')).map(
                        cell => cell.textContent?.trim()
                    ),
                    cellCount: row.querySelectorAll('td').length
                }))
            )
        );

        console.log('==================================================\n');

        // Verify the Last Updated date of every displayed record
        for (let index = 0; index < rowCount; index++) {

            const dateCell = rows.nth(index).locator('td').nth(3);

            await expect(dateCell).toHaveText(
                expectedDisplayDate,
                { timeout: 5000 }
            );
        }

        // Verify the selected Active / Inactive status for every record
        await this.verifySelectedStatus(rows);

        console.log(
            `Verified Last Updated filter result: ${date} (${rowCount} records)`
        );
    }

    // --------------------------------------------------
    // TABLE HELPERS
    // --------------------------------------------------

    private getTable(): Locator {
        return this.page.locator('table').first();
    }

    private getUnderwriterRow(identifier: string): Locator {
        return this.getTable()
            .locator('tbody tr')
            .filter({
                has: this.page.getByText(identifier, { exact: true })
            });
    }

    async verifyUnderwriterDisplayed(identifier: string): Promise<void> {

        const row = this.getUnderwriterRow(identifier);

        await expect(row.first()).toBeVisible({
            timeout: 15000
        });
    }

    async verifyUnderwriterNotCreated(identifier: string): Promise<void> {
        await expect(this.getUnderwriterRow(identifier)).toHaveCount(0);
    }

    async verifyUnderwriterStatus(
        status: 'Active' | 'Inactive'
    ): Promise<void> {

        if (!this.currentUnderwriterIdentifier) {
            throw new Error(
                'No underwriter identifier is available for status verification'
            );
        }

        const email = this.currentUnderwriterIdentifier;
        const row = this.getUnderwriterRow(email);

        await expect(row).toHaveCount(1, {
            timeout: 15000
        });

        await expect(row.locator('td').nth(1)).toHaveText(email);

        await expect(row.locator('td').nth(2)).toHaveText(status, {
            timeout: 15000
        });

        console.log(`Verified ${email} with ${status} status`);
    }

    // --------------------------------------------------
    // ROW ACTIONS
    // --------------------------------------------------

    async openUnderwriterActions(identifier: string): Promise<void> {

        const row = this.getUnderwriterRow(identifier);

        await expect(row).toHaveCount(1, {
            timeout: 15000
        });

        await row.getByRole('button', {
            name: 'Open actions menu'
        }).click();
    }

    async openCurrentUnderwriterActions(): Promise<void> {

        if (!this.currentUnderwriterIdentifier) {
            throw new Error(
                'Search for an underwriter before opening its actions'
            );
        }

        await this.openUnderwriterActions(
            this.currentUnderwriterIdentifier
        );
    }

    private async clickRowAction(actionName: string): Promise<void> {

        const menuItem = this.page.getByRole('menuitem', {
            name: actionName,
            exact: true
        });

        if (await menuItem.count() > 0) {

            await menuItem.waitFor({
                state: 'visible',
                timeout: 10000
            });

            await menuItem.click();

            console.log(`${actionName} menu item clicked`);
            return;
        }

        const menuButton = this.page.getByRole('button', {
            name: actionName,
            exact: true
        });

        if (await menuButton.count() > 0) {

            await menuButton.waitFor({
                state: 'visible',
                timeout: 10000
            });

            await menuButton.click();

            console.log(`${actionName} button clicked`);
            return;
        }

        const textOption = this.page.getByText(
            actionName,
            { exact: true }
        );

        await textOption.first().waitFor({
            state: 'visible',
            timeout: 10000
        });

        await textOption.first().click();

        console.log(`${actionName} action clicked`);
    }

    async selectEditAction(): Promise<void> {

        await this.openCurrentUnderwriterActions();

        await this.clickRowAction('Edit');

        await this.page.waitForLoadState('domcontentloaded')
            .catch(() => { });

        await this.verifyUpdateFormDisplayed();

        console.log('Edit action selected');
    }

    async editUnderwriter(identifier: string): Promise<void> {

        this.currentUnderwriterIdentifier = identifier;

        await this.openUnderwriterActions(identifier);

        await this.clickRowAction('Edit');

        await this.page.waitForLoadState('domcontentloaded')
            .catch(() => { });

        await this.verifyUpdateFormDisplayed();

        console.log('Edit action selected');
    }

    async selectDeactivateAction(): Promise<void> {

        await this.openCurrentUnderwriterActions();
        await this.clickRowAction('Deactivate');

        console.log('Deactivate action selected');
    }

    async confirmDeactivation(): Promise<void> {

        await this.getButton('Deactivate').waitFor({
            state: 'visible',
            timeout: 10000
        });

        await this.getButton('Deactivate').click();

        console.log('Deactivation confirmed');
    }

    async selectActivateAction(): Promise<void> {

        await this.openCurrentUnderwriterActions();
        await this.clickRowAction('Activate');

        console.log('Activate action selected');
    }

    async confirmActivation(): Promise<void> {

        await this.getButton('Activate').waitFor({
            state: 'visible',
            timeout: 10000
        });

        await this.getButton('Activate').click();

        console.log('Activation confirmed');
    }

    async deactivateUnderwriter(identifier: string): Promise<void> {

        this.currentUnderwriterIdentifier = identifier;

        await this.selectDeactivateAction();
        await this.confirmDeactivation();
    }

    async activateUnderwriter(identifier: string): Promise<void> {

        this.currentUnderwriterIdentifier = identifier;

        await this.selectActivateAction();
        await this.confirmActivation();
    }

    // --------------------------------------------------
    // MANDATORY FIELD VALIDATION
    // --------------------------------------------------

    async leaveMandatoryFieldsEmpty(): Promise<void> {

        await this.verifyCreateFormDisplayed();

        console.log('Mandatory fields left empty');
    }

    async verifyMandatoryFieldValidation(): Promise<void> {

        const toast = this.page.locator('li[role="status"]');

        await expect(toast).toBeVisible();

        await expect(toast).toContainText('Validation Error');

        const expectedMessages = [
            'Company name is required',
            'Email is required',
            'Phone is required',
            'Registration number is required',
            'GST number is required',
            'License number is required',
            'Description is required',
            'Address is required',
            'City is required',
            'State is required',
            'Country is required',
            'Postal code is required'
        ];

        for (const message of expectedMessages) {
            await expect(toast).toContainText(message);
        }

        console.log('All mandatory field validation messages verified successfully.');

        // Close the validation toast
        const closeButton = toast.locator('button[toast-close]');

        if (await closeButton.isVisible()) {
            await closeButton.click();
        }
    }
    async verifyEmptyUnderwriterNotCreated(): Promise<void> {

        await this.verifyCreateFormDisplayed();

        console.log(
            'Underwriter was not created because mandatory fields are empty'
        );
    }

    // --------------------------------------------------
    // NOTIFICATIONS
    // --------------------------------------------------

    async verifyNotification(message: string): Promise<void> {

        await expect(
            this.page.getByText(message, { exact: false }).first()
        ).toBeVisible({
            timeout: 15000
        });
    }

    // --------------------------------------------------
    // LOGOUT
    // --------------------------------------------------

    async logoutFromPOSO(): Promise<void> {

        console.log('Waiting for Profile/Account menu...');

        const accountMenu = this.page.getByRole('button', {
            name: 'Account menu',
            exact: true
        });

        await accountMenu.waitFor({
            state: 'visible',
            timeout: 15000
        });

        await accountMenu.click({
            timeout: 15000
        });

        console.log('Profile/Account menu opened successfully.');

        // Wait for Sign out option
        const signOut = this.page.getByRole('menuitem', {
            name: 'Sign out',
            exact: true
        });

        await expect(signOut).toBeVisible({
            timeout: 15000
        });

        await signOut.click({
            timeout: 15000
        });

        await this.verifyLoginPageDisplayed();

        console.log('Logged out from POSO successfully.');
    }

    async verifyLoginPageDisplayed(): Promise<void> {

        await expect(this.page.locator('#email')).toBeVisible({
            timeout: 15000
        });

        await expect(this.page.locator('#password')).toBeVisible();

        await expect(this.page.getByRole('button', {
            name: 'Login'
        })).toBeVisible();
    }

    // --------------------------------------------------
    // BACKWARD COMPATIBILITY
    // --------------------------------------------------

    async returnToBrokerNexus(): Promise<void> {
        await this.navigateToUnderwriters();
    }

    async logoutFromBrokerNexus(): Promise<void> {
        await this.logoutFromPOSO();
    }
}