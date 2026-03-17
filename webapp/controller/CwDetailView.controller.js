sap.ui.define([
	"../controller/BaseController", "../extensions/extendedvaluehelp", "sap/ui/core/Fragment",
	"sap/ui/model/json/JSONModel",
	"../utils/dataformatter", "sap/m/MessageToast", "sap/m/MessageBox", "../utils/services",
	"../utils/appconstant",
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"sap/ui/model/FilterType",
	"../utils/utility",
	"../utils/configuration",
	"../utils/requestlockhelper",
	"../utils/validation",
	"sap/ui/core/routing/History", "sap/ui/core/ValueState"
], function (BaseController, ExtendedValueHelp, Fragment, JSONModel, Formatter, MessageToast, MessageBox, Services,
	AppConstant, Filter, FilterOperator, FilterType, Utility, Config, RequestLockHelper, Validation, History, ValueState
) {
	"use strict";

	return BaseController.extend("nus.edu.sg.cwsnedapwrequest.controller.CwDetailView", {
		formatter: Formatter,

		onInit: function () {
			this.oOwnerComponent = this.getOwnerComponent();
			this.oRouter = this.oOwnerComponent.getRouter();
			this.oModel = this.oOwnerComponent.getModel();

			if (this.oRouter) {
				if (this.oRouter.getRoute("detail")) {
					//handling navigation for detail page
					this.oRouter.getRoute("detail").attachPatternMatched(this._onProjectMatched, this);
					this.oLocalStorage = this.getOwnerComponent().getModel("localStorage");
				}
				if (this.oRouter.getRoute("taskdetail")) {
					//handling navigation for the task detail page
					this.oRouter.getRoute("taskdetail").attachPatternMatched(this._taskInboxLoad, this);
				}
				if (this.oRouter.getRoute("displaydetail")) {
					this.oRouter.getRoute("displaydetail").attachPatternMatched(this._onClaimReportMatched, this);
				}
				if (this.oRouter.getRoute("displayofn")) {
					this.oRouter.getRoute("displayofn").attachPatternMatched(this._onClaimReportofn, this);
				}
			}
		},

		onMoreLinkPress: function () {
			var oExpandableText = this.getView().byId("expandableText");
			oExpandableText.setMaxChars(0); // Show all characters
		},

		/**
		 * Invoke at every point of Project Navigation
		 */
		_onProjectMatched: function (oEvent) {
			//attach the press event to the fiori launchpad back button
			if (sap.ui.getCore().byId("backBtn")) {
				sap.ui.getCore().byId("backBtn").attachBrowserEvent("click", this._flpBackBtn, this);
			}
			sap.ushell.Container.attachLogoutEvent(function (oLogOff) {
				this._fnRequestLockHandling();
			}.bind(this), false);
			this._project = oEvent.getParameter("arguments").project || this._project || "0";
			this._fnInitializeAppModel();
			this.viaRequestorForm = true;
			this.firstTimeUnlockRequest = false;
			this.unLockstop = true;
		},
		_fnInitializeAppModel: function () {
			this.showBusyIndicator();
			this.AppModel = this.getComponentModel("AppModel");
			var oAppModel = this.setComponentModel("AppModel");
			this.AppModel = oAppModel;
			oAppModel.setData(AppConstant);
			this._fnClearAppModel();
			this.generateTokenForLoggedInUser();
			this.AppModel.setProperty("/showValidMessage", false);
			this.AppModel.setProperty("/showChangeReqMessage", false);
			this.AppModel.setProperty("/showCompleteMessage", false);
			this.AppModel.setProperty("/isRecedEdit", true);
		},

		_onClaimReportMatched: function (oEvent) {
			//attach the press event to the fiori launchpad back button
			if (sap.ui.getCore().byId("backBtn")) {
				sap.ui.getCore().byId("backBtn").attachBrowserEvent("click", this._flpBackBtn, this);
			}
			this._project = oEvent.getParameter("arguments").project || this._project || "0";
			this.viaClaimReport = true;
			this._fnInitializeAppModel();
			Utility._fnAppModelSetProperty(this, "/cwsRequest/createCWSRequest", []); // Clear cwrequest model
		},

		_onClaimReportofn: function (oEvent) {
			if (sap.ui.getCore().byId("backBtn")) {
				sap.ui.getCore().byId("backBtn").attachBrowserEvent("click", this._flpBackBtn, this);
			}
			this._project = oEvent.getParameter("arguments").project || this._project || "0";
			this.viaClaimofn = true;
			this._fnInitializeAppModel();
			Utility._fnAppModelSetProperty(this, "/cwsRequest/createCWSRequest", []); // Clear cwrequest model
		},

		_fnRefreshAssistance: function (assistanceData) {
			var oView = this.getView();
			var CwsSrvModel = this.oOwnerComponent.getModel("CwsSrvModel");
			var reqUniqueId = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID");
			var iMigrate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/MIGRATED");

			var orFilter = [],
				aFilter = [];
			if (assistanceData.length > 0) {
				jQuery.sap.each(assistanceData, function (i, element) {
					orFilter.push(new sap.ui.model.Filter("ULU_C", FilterOperator.EQ, element.STAFF_ULU));
					orFilter.push(new sap.ui.model.Filter("FDLU_C", FilterOperator.EQ, element.STAFF_FDLU));
				});
				aFilter.push(new sap.ui.model.Filter(orFilter, false));
				CwsSrvModel.read("/ChrsFdluUlus", {
					filters: aFilter,
					success: function (oData) {
						if (oData.results.length) {
							var idx;
							jQuery.sap.each(assistanceData, function (i, element) {
								idx = oData.results.findIndex(x => x.ULU_C === element.STAFF_ULU);
								element.STAFF_ULU_T = oData.results[idx].ULU_T;
								element.isFdluEnabled = Boolean(element.STAFF_ULU_T);
								idx = oData.results.findIndex(x => x.FDLU_C === element.STAFF_FDLU);
								element.STAFF_FDLU_T = oData.results[idx].FDLU_T;
							});
							this.AppModel.setProperty("/cwsRequest/createCWSRequest/assistanceList", (assistanceData) ? assistanceData : []);
						}
					}.bind(this),
					error: function (oError) {

					}
				});
			}

		},
		_fnRefreshAttachment: function () {
			var oView = this.getView();
			this.AppModel.setProperty("/cwsRequest/validationRequest/cbDoctypeVState", ValueState.None);
			this.AppModel.setProperty("/cwsRequest/validationRequest/cbDoctypeVStateText", "");
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/attachmentTypeDesc", "");
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/attachmentType", "");
			this.AppModel.setProperty("/fileName", "");
			this.AppModel.setProperty("/visfileName", false);
			var oSubmission = this.AppModel.getProperty("/oRequestHistory");
			var CwsSrvModel = this.oOwnerComponent.getModel("CwsSrvModel");
			var oReqUniqueId = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID");
			var aFilter = [];
			var andFilter = [];
			andFilter.push(new sap.ui.model.Filter("SOURCE_TYPE", FilterOperator.EQ, '144'));
			andFilter.push(new Filter("IS_DELETED", FilterOperator.EQ, 'N'));

			if (oSubmission && oSubmission.length > 1) {
				var orFilter = [];
				for (var i = 0; i < oSubmission.length; i++) {
					orFilter.push(new sap.ui.model.Filter("REFERENCE_ID", FilterOperator.EQ, oSubmission[i].reqUniqueId));
				}
				andFilter.push(new sap.ui.model.Filter(orFilter, false));
			} else {
				andFilter.push(new sap.ui.model.Filter("REFERENCE_ID", FilterOperator.EQ, oReqUniqueId));
			}

			aFilter.push(new sap.ui.model.Filter(andFilter, true));
			if (this.AppModel.getProperty("/oCopyMode") === "Copied") {
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/attachmentList/results", []);
			} else {
				CwsSrvModel.read("/AttachmentsDatas", {
					filters: aFilter,
					success: function (oData) {
						if (oData.results.length) {
							this.AppModel.setProperty("/oSyncAttach", false);
							this.AppModel.setProperty("/cwsRequest/createCWSRequest/attachmentList", oData);
						} else {
							this.AppModel.setProperty("/cwsRequest/createCWSRequest/attachmentList/results", []);
						}
					}.bind(this),
					error: function (oError) {

					}
				});
			}
		},

		onPressSyncAttach: function () {
			this.lastSuccessRun = new Date();
			try {
				this.showBusyIndicator();
				var draftId = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID");
				var oProcessCode = this.AppModel.getProperty("/cwsRequest/createCWSRequest/PROCESS_CODE");

				var oParameter = {
					draftId: draftId,
					processCode: oProcessCode,
					massAttachmentId: "NA"
				};

				var oHeaders = Formatter._amendHeaderToken(this);
				var serviceUrl = Config.dbOperations.syncAttachment;
				Services._loadDataAttachment(serviceUrl, oParameter, "GET", oHeaders, function (oData) {
					oData = oData.getSource().getData();
					if (oData.attachmentFiles && oData.attachmentFiles[0].status === "S") {
						this._fnRefreshAttachment();
						this.hideBusyIndicator();
					} else {
						this.AppModel.setProperty("/cwsRequest/createCWSRequest/attachmentList/results", []);
						var msg = oData.message;
						MessageBox.error(msg);
						this.hideBusyIndicator();
					}
				}.bind(this));
			} catch (oError) {
				this.hideBusyIndicator();
			}

		},

		handleFileSizeExceed: function () {
			return MessageBox.error(this.getI18n("CwsRequest.Attachments.Note2"));
		},
		// Begin of comment - CCEV3364 - commented the function since it is not in use
		/**
		 * Frame Data For Attachment Upload
		 */
		// frameDataForAttachmentUpload: function (oEvent) {
		// 	var draftId = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID");
		// 	var processCode = this.AppModel.getProperty("/cwsRequest/createCWSRequest/PROCESS_CODE");
		// 	var attachmentTypeDesc = this.AppModel.getProperty("/cwsRequest/createCWSRequest/attachmentTypeDesc");
		// 	var attachmentType = this.AppModel.getProperty("/cwsRequest/createCWSRequest/attachmentType");
		// 	if (attachmentType === "ATT04") {
		// 		attachmentTypeDesc = this.AppModel.getProperty("/cwsRequest/createCWSRequest/otherAttachmentName");
		// 	}
		// 	var file = oEvent.getSource().oFileUpload.files[0];
		// 	if ("/^[!@#$%^&*()_+\-=\[\]{};':\\|,.<>\/?]*$/".indexOf(file.name) >= 0) {
		// 		this.hideBusyIndicator();
		// 		return MessageBox.error(this.getI18n("CwsRequest.Attachments.FileNameValidation1"));
		// 	}

		// 	if (file.size > 5000000) {
		// 		this.hideBusyIndicator();
		// 		return MessageBox.error(this.getI18n("CwsRequest.Attachments.Note2"));
		// 	}
		// 	var form = new FormData();
		// 	form.append("files", file, file.name);
		// 	form.append("processCode", processCode);
		// 	form.append("draftId", draftId);
		// 	form.append("fileName", file.name);
		// 	form.append("attachmentType", attachmentTypeDesc);
		// 	return form;
		// },
		// End of comment - CCEV3364

		onUploadFile: function (oEvent) {
			var oView = this.getView(),
				attachmentType = this.AppModel.getProperty("/cwsRequest/createCWSRequest/attachmentType"),
				aValidationMessages = this.AppModel.getProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages"); //Added CCEV3364 - Donot upload file if there is any error in message model
			// Begin of change - CCEV3364
			if (aValidationMessages.length > 0) {
				this.onPressErrorMessages();
				return;
			}
			// End of change - CCEV3364
			if (attachmentType) {
				this.AppModel.setProperty("/cwsRequest/validationRequest/cbDoctypeVState", ValueState.None);
				this.onUploadChange();
			} else {
				this.AppModel.setProperty("/cwsRequest/validationRequest/cbDoctypeVState", ValueState.Error);
				this.AppModel.setProperty("/cwsRequest/validationRequest/cbDoctypeVStateText", this.getI18n("CwsRequest.AttachmnentType.Message"));
			}
		},

		onChangeFileUpload: function (oEvent) {
			var oFiles = oEvent.getSource();
			var file = oFiles.oFileUpload.files[0];

			// Begin of change - CCEV3364 - added validation of special character in file name
			var bValidateFileError = false;
			bValidateFileError = this._checkFileNameSpecialChar(file);
			if (bValidateFileError) {
				//Update message model with file name validation
				var aValidation = [];
				aValidation.push(Validation._formatMessageList("Error", "File Upload Error",
					this.getI18n("CwsRequest.Attachments.FileNameValidation1")));
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", aValidation);
				this.onPressErrorMessages();
				//Hide busy indicator and display message box validation
				this.hideBusyIndicator();
				return;
			}
			// End of change - CCEV3364

			this.AppModel.setProperty("/fileName", file.name);
			this.AppModel.setProperty("/visfileName", true);
		},

		/**
		 * Check special character in file name
		 * oFile{object} - File upload data
		 */
		_checkFileNameSpecialChar: function (oFile) {
			let sSplChar = /[!@#$%^&*()+\=\[\]{};':"\\|,.<>\/?]+/,
				bContainsSplChar = false,
				aFileName = oFile.name.split("."); //Split the filename with name and extension separate.
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", []);
			if (aFileName.length > 2) { //validation for "." character
				bContainsSplChar = true;
			} else {
				if (sSplChar.test(aFileName[0])) { //Validation for special characters.
					bContainsSplChar = true;
				}
			}
			return bContainsSplChar;
		},

		onUploadChange: function () {
			this.showBusyIndicator();
			this.lastSuccessRun = new Date();
			var serviceUrl = Config.dbOperations.uploadAttachment;
			var oView = this.getView(),
				oFiles = sap.ui.core.Fragment.byId(oView.getId(), "fileUploader");
			var draftId = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID");
			var oProcessCode = this.AppModel.getProperty("/cwsRequest/createCWSRequest/PROCESS_CODE");
			var attachmentTypeDesc = this.AppModel.getProperty("/cwsRequest/createCWSRequest/attachmentTypeDesc");
			var attachmentType = this.AppModel.getProperty("/cwsRequest/createCWSRequest/attachmentType");

			/*if (attachmentType === "ATT04") {
				attachmentTypeDesc = this.AppModel.getProperty("/cwsRequest/createCWSRequest/otherAttachmentName");
			}*/
			if (oFiles.oFileUpload.files.length && attachmentType) {
				this.showBusyIndicator();
				var file = oFiles.oFileUpload.files[0];
				if (file.size > 5000000) {
					this.hideBusyIndicator();
					return MessageBox.error("Maximum size allowed for each attachment is 5 MB.");
				}
				var form = new FormData();
				form.append("files", file, file.name);
				form.append("processCode", oProcessCode);
				form.append("draftId", draftId);
				form.append("fileName", file.name);
				form.append("attachmentType", attachmentTypeDesc);
				//added role as well
				var role = this.AppModel.getProperty("/userRole");
				form.append("role", role);
				var oHeaders = Utility._headerToken(this);
				delete oHeaders["Content-Type"];
				var settings = {
					"url": serviceUrl,
					"method": "POST",
					"timeout": 0,
					"headers": oHeaders,
					"processData": false,
					"mimeType": "multipart/form-data",
					"contentType": false,
					"data": form
				};
				$.ajax(settings)
					.done(function (response) {
						var oResponse = JSON.parse(response);
						if (oResponse.status === "S") {
							this._fnRefreshAttachment();
							oFiles.clear();
						} else {
							this.handleErrorDialog(response);
						}
					}.bind(this))
					.fail(function (response) {
						this.handleErrorDialog(response);
					}.bind(this))
					.always(function () {
						this.hideBusyIndicator();
					}.bind(this));
			} else {
				this.hideBusyIndicator();
				return MessageToast.show("Please browse & select the file to upload.");
			}
		},
		handlefileTypemismatch: function (oEvent) {
			return MessageBox.error("Only jpg, jpeg, png, pdf, xls, xlsx, doc, docx file extensions allowed.");
		},

		handleFilenameLength: function (oEvent) {
			return MessageBox.error("Filename should contain 100 characters only.");
		},

		handleUploadComplete: function () {
			this._fnRefreshAttachment();
		},
		onUploadDocument: function (oEvent) {
			var oUploader = this.getView().byId("UploadSet");
			var aIncompletedItems = oUploader.getIncompleteItems();
			var serviceUrl = Config.dbOperations.uploadAttachment;
			for (var t = 0; t < aIncompletedItems.length; t++) {
				var oIncompletedItems = aIncompletedItems[t];
			}
		},

		_flpBackBtn: function (oEvent) {
			var isFlpBackButtonPressed = this.AppModel.getProperty("/isFlpBackButtonPressed");
			var presisttabkey = this.AppModel.getProperty("/prevSelectedKeyOfIconTabBar");
			var Status = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_STATUS");
			this.AppModel.setProperty("/oParameterNew", "");
			if (isFlpBackButtonPressed != 'Y') {
				if (Status === "31" || Status === "44" || Status === "45" || Status === "46") {
					var saveSource = 'onCloseSaveCall';
					this.onPressSaveDraftRequest(saveSource, null, false);
				}
				this.AppModel.setProperty("/isFlpBackButtonPressed", 'Y');
			}
			if ((this.viaRequestorForm || this.viaInbox) && !this.firstTimeUnlockRequest) {
				this.firstTimeUnlockRequest = true;
				this._fnRequestLockHandling();
			}
			this.runAutoSave = false; //stop auto save
			this._fnClearLocal();
		},

		_taskInboxLoad: function (oEvent) {
			//attach the press event to the fiori launchpad back button
			if (sap.ui.getCore().byId("backBtn")) {
				sap.ui.getCore().byId("backBtn").attachBrowserEvent("click", this._flpBackBtn, this);
			}
			sap.ushell.Container.attachLogoutEvent(function (oLogOff) {
				this._fnRequestLockHandling();
			}.bind(this), false);
			//get draft Id
			this._project = oEvent.getParameter("arguments").project || this._project || "0";
			this.taskId = oEvent.getParameter("arguments").taskId;
			this.taskName = oEvent.getParameter("arguments").taskName;
			this.viaInbox = true;
			this._fnInitializeAppModel();
			this.firstTimeUnlockRequest = false;
			this.unLockstop = true;
		},

		generateTokenForLoggedInUser: function () {
			Services.fetchLoggedUserToken(this, function (oRetData) {
				Utility._assignTokenAndUserInfo(oRetData, this);
				this._fetchAuthToken();
			}.bind(this));

		},
		_fetchAuthToken: function () {
			var oView = this.getView();
			var oObjectPageLayout = oView.byId("objPgLyoutDetlScrn");
			var oSectionToSelect = oView.byId("basic"); // Replace with the actual section ID you want to select

			if (oSectionToSelect) {
				oObjectPageLayout.setSelectedSection(oSectionToSelect);
			}
			var serviceName = Config.dbOperations.metadataClaims;
			var oHeaders = Utility._headerToken(this);
			var oDataModel = new sap.ui.model.odata.v2.ODataModel({
				serviceUrl: serviceName,
				headers: oHeaders
			});
			oDataModel.setUseBatch(false);
			oDataModel.metadataLoaded().then(function () {
				this.getOwnerComponent().setModel(oDataModel, "CwsSrvModel");
				var key = this.AppModel.getProperty("/iconTabBarSelectedKey");
				if (localStorage && key === "Draft") {
					var myValue = localStorage.getItem("New_DraftID");
					if (myValue) {
						this._project = "CwsRequestViews('" + myValue + "')";
					}
				}
				if (this.viaInbox) {
					this._fnTaskidStatus(oDataModel);
				} else if (this._project !== "NEW") {
					this._fnGetCwsRequestData(oDataModel);
				} else {
					this._fnHandleNewRequest();
				}
				this.hideBusyIndicator();
			}.bind(this));
			this.AppModel.setProperty("/isAutoApproval", false);
			this.AppModel.setProperty("/isofflineApproval", false);
			this.AppModel.setProperty("/oSourceCall", "");
			this.AppModel.setProperty("/oSyncAttach", false);
		},

		_fnTaskidStatus: function () {
			if (this.taskId && this.viaInbox) {
				this.AppModel.setProperty("/oTaskDetails", []);
				var CwsSrvModel = this.oOwnerComponent.getModel("CwsSrvModel");
				var filters = Utility._generateFilter("TASK_INST_ID", [this.taskId]);
				Services._readDataUsingOdataModel("/TaskDetailss", CwsSrvModel, this, filters, function (oData) {
					var oData = oData.results;
					if (oData.length > 0) {
						this.AppModel.setProperty("/oTaskDetails", oData);
						this._fnGetCwsRequestData(CwsSrvModel);
						var oMsg = this._fnshowTaskError(oData[0]);
						if (oMsg && oMsg !== "view") {
							Utility._fnErrorDialog(this, oMsg, function () {
								Utility._fnCrossAppNavigationToInbox();
							}.bind(this));
						}
					}
				}.bind(this));
			}
		},

		_fnshowTaskError: function (data) {
			var oMsg = "";
			if (data.TASK_STATUS === "97" && data.TASK_NAME !== this.taskName) {
				oMsg = "This task is no longer Active, the requestor has retracted this request, hence you'll be redirected to main page.";
			}

			if (data.TASK_STATUS === "99") {
				oMsg = "This task is no longer active";
			}

			if (data.TASK_STATUS === "97" && data.TASK_NAME === this.taskName) {
				oMsg = "view";
				this.AppModel.setProperty("/showRejectButton", false);
				this.AppModel.setProperty("/showApproveButton", false);
				this.AppModel.setProperty("/showEditButton", false);
				this.AppModel.setProperty("/showCompleteMessage", true);
				Utility._fnAppModelSetProperty(this, "/isClaimLocked", false);
				Utility._fnAppModelSetProperty(this, "/isClaimLockedMessage", "");
			}

			return oMsg;
		},

		_handleAutoSave: function () {
			this.autoSaveTrigger = new sap.ui.core.IntervalTrigger();
			//set the interval of 3 mins between auto save
			this.autoSaveTrigger.setInterval(180000);
			// this.autoSaveTrigger.setInterval(30);
			this.autoSaveTrigger.addListener(function () {
				var draftID = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID");
				if (draftID)
					localStorage.setItem("New_DraftID", draftID);
				if (this.runAutoSave && draftID) {
					if (Utility.checkForLastRun(this.lastSuccessRun)) {
						this.AppModel.setProperty("/oAutosave", "AutoSave");
						this.onPressSaveDraftRequest("Save", null, false);
					}
				} else {
					return;
				}
			}.bind(this));
		},

		/**
		 * Handle New Request Submission
		 */
		_fnHandleNewRequest: function () {
			var userRole = this.AppModel.getProperty("/userRole");
			var loggedInUserNid = this.AppModel.getProperty("/primaryAssigment/NUSNET_ID");
			var selectedStaffNid = this.AppModel.getProperty("/cwsRequest/createCWSRequest/STAFF_NUSNET_ID");

			var staffId = (this.AppModel.getProperty("/cwsRequest/createCWSRequest/STAFF_ID")) ? this.AppModel.getProperty(
				"/cwsRequest/createCWSRequest/STAFF_ID") : this.AppModel.getProperty("/loggedInUserStfNumber");
			var concurrentStaffId = this.AppModel.getProperty("/cwsRequest/createCWSRequest/CONCURRENT_STAFF_ID");

			this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", []);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/attachmentList/results", []);
			this._fnFetchUserDetailFromChrsJobInfo(staffId, concurrentStaffId);
			this.initializeModel(this._project);
		},
		/**
		 * Retrieve CWS Request Data
		 */
		_fnGetCwsRequestData: function () {
			Promise.all([Utility.retrieveNonDecimalCurrencies(this), Utility.retrieveStatusConfig(this)]).then((result) => {
				var CwsSrvModel = this.oOwnerComponent.getModel("CwsSrvModel");
				var requestData = CwsSrvModel.getProperty("/" + this._project);
				CwsSrvModel.read("/" + this._project, {
					urlParameters: {
						"$expand": "CwsAssistanceDetails,CwsPaymentsDetails,CwsYearSplitDetails,RemarksDataDetails"
					},
					success: function (oData) {
						this.setCwsRequestData(oData);
					}.bind(this),
					error: function (oError) {}
				});
			});
		},
		/**
		 * Set CWS Request data upon retrieval
		 */
		setCwsRequestData: function (requestData) {
			try {
				this.AppModel.setProperty("/cwsRequest/createCWSRequest", requestData);
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", []);
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/paymentList", (requestData.CwsPaymentsDetails && requestData.CwsPaymentsDetails
					.results) ? requestData.CwsPaymentsDetails.results : []);
				var aPaymentList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/paymentList");
				aPaymentList.sort((a, b) => a.PAYMENT_ID.slice(4, 14) - b.PAYMENT_ID.slice(4, 14));
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/paymentList", aPaymentList);
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/receivedPaymentList", []);
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/durationSplitList", (requestData.CwsYearSplitDetails && requestData.CwsYearSplitDetails
					.results) ? requestData.CwsYearSplitDetails.results : []);
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/REMARKS", (requestData.RemarksDataDetails && requestData.RemarksDataDetails
					.results) ? requestData.RemarksDataDetails.results : []);
				// this.onStaffphotoLoad();
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/statusDisplay", requestData.STATUS_ALIAS);

				this._fnRefreshAssistance(requestData.CwsAssistanceDetails.results);
				this._fnFetchUserDetailFromChrsJobInfo(requestData.STAFF_ID, requestData.CONCURRENT_STAFF_ID, requestData);
				//Manage Payment List Details
				this.managePaymentDetails();

				//Call All the Other Initialization Models
				this.initializeModel(this._project, true);
				this._fnRefreshAttachment();
				var oData = this.AppModel.getProperty("/cwsRequest/createCWSRequest/attachmentList");
				if (requestData.MASS_REF_UPLOAD_ID && requestData.MASS_REF_VAL && (!oData || oData.length === 0)) {
					this.AppModel.setProperty("/oSyncAttach", true);
				}

				// Payment section
				this.AppModel.setProperty("/paymenticonTabBarSelectedKey", "AgreedPayments");

				//handling locking
				if ((requestData.LOCKED_BY_USER_NID !== this.AppModel.getProperty("/loggedInUserStfNumber")) && requestData.IS_LOCKED === "X") {
					Utility._fnAppModelSetProperty(this, "/isClaimLocked", true);

					var sfilters = new Filter({
						filters: [new Filter("SF_STF_NUMBER", FilterOperator.EQ, requestData.LOCKED_BY_USER_NID)]
					});
					var CwsSrvModel = this.oOwnerComponent.getModel("CwsSrvModel");
					CwsSrvModel.read("/UserLookups", {
						filters: [sfilters],
						success: function (oData) {
							if (oData.results.length) {
								var name = oData.results[0].FULL_NM + "(" + oData.results[0].NUSNET_ID + ")";
								Utility._fnAppModelSetProperty(this, "/isClaimLockedMessage",
									"Request is already locked by the user".concat(" : ", name));
							} else {
								Utility._fnAppModelSetProperty(this, "/isClaimLockedMessage",
									"Request is already locked by the user".concat(" : ", requestData.LOCKED_BY_USER_NID));
							}
						}.bind(this)
					});

				} else {
					Utility._fnAppModelSetProperty(this, "/isClaimLocked", false);
					Utility._fnAppModelSetProperty(this, "/isClaimLockedMessage", "");
				}

				if (this.AppModel.getProperty("/cwsRequest/createCWSRequest/showCompleteMessage")) {
					Utility._fnAppModelSetProperty(this, "/isClaimLocked", false);
					Utility._fnAppModelSetProperty(this, "/isClaimLockedMessage", "");
				}

				// offline approvel visibility
				if (this.AppModel.getProperty("/cwsRequest/createCWSRequest/MIGRATED") !== "MG") {
					this.AppModel.setProperty("/isAutoApproval", this.AppModel.getProperty("/cwsRequest/createCWSRequest/OFFLINE_APPROVAL") === "Y" ?
						true : false);
				} else {
					var ovalue = this.AppModel.getProperty("/cwsRequest/createCWSRequest/OFFLINE_APPROVAL");
					this.AppModel.setProperty("/isAutoApproval", ovalue === "" ? false : true);
				}

				if (this.AppModel.getProperty("/oCopyMode") === "Copied") {
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/REMARKS", []);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/RemarksDataDetails", []);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/CwsYearSplitDetails", []);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/CwsPaymentsDetails", []);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/receivedPaymentList", []);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/attachmentList", []);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/REQUEST_STATUS", "31");
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID", "");
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/REQUEST_ID", "");
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/statusDisplay", 'Draft');
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/MIGRATED", '');
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/SOURCE", '');
					this.AppModel.setProperty("/showSubmitButton", false);
					this.AppModel.setProperty("/isFormEditable", true);
					this.AppModel.setProperty("/showSaveButton", true);
					this.AppModel.setProperty("/showHistoryButton", false);
					this.AppModel.setProperty("/showRetractButton", false);
					this.AppModel.setProperty("/showWithdrawButton", false);
					this.AppModel.setProperty("/showCloseButton", false);

					$.each(this.AppModel.getProperty("/cwsRequest/createCWSRequest/durationSplitList"), function (idx, obj) {
						delete obj.SPLIT_ID;
						delete obj.REFERENCE_ID;
					}.bind(this));
					$.each(this.AppModel.getProperty("/cwsRequest/createCWSRequest/paymentList"), function (idx, obj) {
						delete obj.PAYMENT_ID;
						delete obj.REFERENCE_ID;
					}.bind(this));

					this.onPressSaveDraftRequest("Save", null, false);
				}

				this.ocwsRequest = $.extend(true, {}, this.AppModel.getProperty("/cwsRequest/createCWSRequest"));
				var userRole = this.AppModel.getProperty("/userRole");
				//Handle Request locking
				Utility.handlingSession(this);
				var AppModel = this.AppModel.getProperty("/");
				if (userRole !== "CW_ESS" && !this.AppModel.getProperty("/showCompleteMessage")) {
					RequestLockHelper._handleLocking(this, this.getI18n("ClaimDetail.Lock"), AppModel.cwsRequest.createCWSRequest.REQ_UNIQUE_ID,
						Utility._fnHandleStaffId(this),
						function (oData) {
							if (oData.error) {
								MessageBox.show(oData.message);
							}
						}.bind(this));
				}

				if (this.viaRequestorForm && AppModel.cwsRequest.createCWSRequest.REQUEST_STATUS === '31') {
					this.lastSuccessRun = new Date();
					this.runAutoSave = true;
					this._handleAutoSave();
				}

				//block the access for the user who already took action on the request or in future logged in user will be taking action
				//Matching task agents
				var oMatchingAgents = Utility._fnHandleTaskAgent(this, Utility._fnHandleStaffId(this), requestData.STAFF_ID, requestData.REQ_UNIQUE_ID,
					requestData.REQUEST_ID, requestData.PROCESS_CODE, this.AppModel.getProperty("/userRole"));
				if (oMatchingAgents.bTaskAgentFlag) {
					Utility.handleVisibilityForTaskAgent(this, false);
					MessageBox.error(oMatchingAgents.bMessage)
				}

				this.hideBusyIndicator();
			} catch (e) {
				this.showDialogWithTimer();
			}
		},

		onSelectPaymentIconFilter: function (oEvent) {
			var sKey = oEvent.getParameter("selectedKey");
			this.AppModel.setProperty("/paymenticonTabBarSelectedKey", sKey);
			if (sKey === 'ReceivedPayments') {
				var oRemList = []
				var oRemuneration = this.AppModel.getProperty("/remunerationList");
				// var oCont = this.AppModel.getProperty("/cwsRequest/createCWSRequest/CwsPaymentsDetails/results");
				var oCont = this.AppModel.getProperty("/cwsRequest/createCWSRequest/paymentList");
				// Begin of change - REQP2R2010
				// oRemList = oRemuneration.filter(obj1 => oCont.some(obj2 => obj1.CONFIG_KEY === obj2.REMUNERATION_TYPE));
				oRemList = oRemuneration.filter(obj1 => obj1.CONFIG_KEY === this.getI18n("CwsRequest.Rmn.Monetary"));
				// End of change - REQP2R2010
				this.AppModel.setProperty("/receivedPaymentRemType", oRemList);
				if (this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_STATUS") !== this.getI18n("CwsRequest.Status.Approved")) {
					this.AppModel.setProperty("/isRecedEdit", false);
				}
				this.AppModel.refresh(true);

				// Only one Remuneration Type is selected
				if (oRemList instanceof Array && oRemList.length === 1) {
					var receivedPaymentList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/receivedPaymentList");
					jQuery.sap.each(receivedPaymentList, function (i, pElement) {
						pElement.REMUNERATION_TYPE = oRemList[0].CONFIG_KEY;
					});

					this.AppModel.setProperty("/cwsRequest/createCWSRequest/receivedPaymentList", receivedPaymentList);
				}
			}
		},

		/**
		 * Manage Payment List Population
		 */
		managePaymentDetails: function () {
			var oData = this.AppModel.getProperty("/cwsRequest/createCWSRequest/paymentList");

			var paymentList = oData.filter(obj => obj.IS_DELETED == 'N' || obj.IS_DELETED == null);

			var oAgreedPaymentData = [],
				oReceivableData = [];
			jQuery.sap.each(paymentList, function (p, element) {
				if (!element.BIZ_EXP_CRNCY) {
					element.BIZ_EXP_CRNCY = element.CURRENCY;
				}
			}.bind(this));

			jQuery.sap.each(paymentList, function (p, element) {
				element.isReceivable = (element.PAYMENT_TYPE === "A") ? false : true;
				//To-Do Handling for Approved Requests
			}.bind(this));

			jQuery.sap.each(paymentList, function (p, element) {
				element.IS_WAIVED = (element.IS_WAIVED) ? element.IS_WAIVED : "N";
				if (element.PAYMENT_TYPE === "R") {
					oReceivableData.push(element);
				} else {
					oAgreedPaymentData.push(element);
				}
			}.bind(this));

			for (var i = 0; i < oAgreedPaymentData.length; i++) {
				if (oAgreedPaymentData[i].REMUNERATION_TYPE === "RMN04") {
					oAgreedPaymentData[i].E_WAIVED = true;
					// Begin of change - CCEV3364
					// break;
					// End of change - CCEV3364
				}
			}
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/paymentList", oAgreedPaymentData);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/receivedPaymentList", oReceivableData);
		},
		/**
		 * Handle Visibility of the UI Controls
		 */
		manageUIControls: function (sourceReq) {
			var copyMode = this.AppModel.getProperty("/oCopyMode");
			if (!copyMode || (copyMode && copyMode !== "Copied")) {
				this.onPressRequestHistory();
			}
			if (this.taskName) {
				this.AppModel.setProperty("/userRole", this.taskName);
			}
			this.AppModel.setProperty("/showSaveButton", (sourceReq === "NEW") ? true : false);
			this.AppModel.setProperty("/showSubmitButton", (sourceReq === "NEW") ? true : false);
			this.AppModel.setProperty("/showRejectButton", false);
			this.AppModel.setProperty("/showApproveButton", false);
			this.AppModel.setProperty("/showEditButton", false);
			this.AppModel.setProperty("/showUpdateButton", false);
			this.AppModel.setProperty("/showCancelButton", false);
			this.AppModel.setProperty("/isFormEditable", (sourceReq === "NEW") ? true : false);
			this.AppModel.setProperty("/showHistoryButton", false);
			this.AppModel.setProperty("/showDeleteButton", false);
			this.AppModel.setProperty("/showRetractButton", false);
			this.AppModel.setProperty("/showWithdrawButton", false);
			// this.AppModel.setProperty("/showCloseButton", false);
			this.AppModel.setProperty("/isAttachment", false);
			this.AppModel.setProperty("/isWaived", false);
			this.AppModel.setProperty("/showEditButtonApproved", false);

			var requestData = this.AppModel.getProperty("/cwsRequest/createCWSRequest");
			var odate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/END_DATE");
			var oRole = this.AppModel.getProperty("/userRole");
			if (this.viaInbox) {
				var oData = this.AppModel.getProperty("/oTaskDetails");
				this.AppModel.setProperty("/isFormEditable", false);
				this.AppModel.setProperty("/isAttachment", true);
				this.AppModel.setProperty("/exitFullScreen", false);
				if (oData[0].TASK_STATUS === "95" && oData[0].TASK_NAME === this.taskName) {
					this.AppModel.setProperty("/showRejectButton", true);
					this.AppModel.setProperty("/showApproveButton", true);
				}

				if (this.taskName === this.getI18n("CwsRequest.OHRSS") && requestData.REQUEST_STATUS === "32") {
					this.AppModel.setProperty("/showEditButton", true);
					this.AppModel.setProperty("/isWaived", true);
				}
				if ((requestData.SUBMITTED_BY === this.AppModel.getProperty("/loggedInUserStfNumber") || requestData.STAFF_ID === this.AppModel.getProperty(
						"/loggedInUserStfNumber"))) {
					this.AppModel.setProperty("/showRejectButton", false);
					this.AppModel.setProperty("/showApproveButton", false);
					this.AppModel.setProperty("/showEditButton", false);
					this.AppModel.setProperty("/showValidMessage", true);
				}

				if (oData[0].TASK_STATUS === "97" && oData[0].TASK_NAME === this.taskName) {
					this.AppModel.setProperty("/showRejectButton", false);
					this.AppModel.setProperty("/showApproveButton", false);
					this.AppModel.setProperty("/showEditButton", false);
					this.AppModel.setProperty("/showCompleteMessage", true);
				}

			}
			if (this.viaRequestorForm) {
				if (this.AppModel.getProperty("/showValidMessage") === false) {
					if (requestData.REQUEST_STATUS === "38" &&
						(requestData.SUBMITTED_BY === this.AppModel.getProperty("/loggedInUserStfNumber") || requestData.STAFF_ID === this.AppModel.getProperty(
							"/loggedInUserStfNumber"))) {
						this.AppModel.setProperty("/showEditButtonApproved", true);
						this.AppModel.setProperty("/oReceivedPay", true);
						// this.AppModel.setProperty("/showCloseButton", true);
						this.AppModel.setProperty("/showWithdrawButton", true);
					}
					if (requestData.REQUEST_STATUS === "31" || requestData.REQUEST_STATUS === '44' || requestData
						.REQUEST_STATUS === '45' || requestData.REQUEST_STATUS === '46') {
						this.AppModel.setProperty("/showDeleteButton", true);
					}

					if (requestData.STATUS_ALIAS !== "Draft" && requestData.SUBMISSION_TYPE !== 'U' && (requestData.REQUEST_STATUS === "35" ||
							requestData.REQUEST_STATUS === "36" || requestData.REQUEST_STATUS ===
							"37")) {
						this.AppModel.setProperty("/showEditButton", true);
						// this.AppModel.setProperty("/oEditKey", "A");
						// this.ocwsRequest = $.extend(true, {}, this.AppModel.getProperty("/cwsRequest/createCWSRequest"));
						// this.AppModel.setProperty("/showUpdateButton", true);
						// this.AppModel.setProperty("/isFormEditable", true);
					}

					if ((requestData.REQUEST_STATUS === "32" || requestData.REQUEST_STATUS === "33" || requestData.REQUEST_STATUS === "34") && (
							requestData.SUBMITTED_BY === this.AppModel.getProperty("/loggedInUserStfNumber") || requestData.STAFF_ID === this.AppModel
							.getProperty("/loggedInUserStfNumber"))) { // Inprocess request
						this.AppModel.setProperty("/showRetractButton", true);
					}
				}

				if (requestData.REQUEST_STATUS === '' || requestData.REQUEST_STATUS === '31' || requestData.REQUEST_STATUS ===
					'44' || requestData.REQUEST_STATUS === '45' || requestData.REQUEST_STATUS === '46') {
					this.AppModel.setProperty("/isFormEditable", true);
					this.AppModel.setProperty("/showSaveButton", true);
					this.AppModel.setProperty("/showSubmitButton", true);
				}

				Utility._fnDeptAdminEdit(requestData.ULU, requestData.FDLU, this);

				if (this.AppModel.getProperty("/sEdit") && (oRole === "CW_DEPARTMENT_ADMIN" || oRole === "CW_OHRSS") && requestData.REQUEST_STATUS ===
					'38') { //Added OHRSS - Workflow changes - adding OHRSS
					this.AppModel.setProperty("/showEditButtonApproved", true);
					this.AppModel.setProperty("/showWithdrawButton", true);
					// if (new Date() > odate) {
					// 	this.AppModel.setProperty("/showCloseButton", true);
					// }
				}

				var oMigrate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/MIGRATED");
				var oEndDate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/END_DATE");
				var oProcess = this.AppModel.getProperty("/cwsRequest/createCWSRequest/PROCESS_NAME");
				if ((oMigrate === "MG" || oMigrate === "MC") && oEndDate <= new Date(this.getI18n("CwsRequest.MigrationDate.Allowed"))) {
					this.AppModel.setProperty("/showRetractButton", false);
					this.AppModel.setProperty("/showWithdrawButton", false);
					this.AppModel.setProperty("/showEditButtonApproved", false);
					this.AppModel.setProperty("/showDeleteButton", false);
					// this.AppModel.setProperty("/showCloseButton", false);
					this.AppModel.setProperty("/isFormEditable", false);
				}

				if ((oMigrate === "MG" || oMigrate === "MC") && oProcess === "INT_CWS") {
					this.AppModel.setProperty("/showRetractButton", false);
					this.AppModel.setProperty("/showWithdrawButton", false);
					this.AppModel.setProperty("/showEditButtonApproved", false);
					this.AppModel.setProperty("/showDeleteButton", false);
					// this.AppModel.setProperty("/showCloseButton", false);
					this.AppModel.setProperty("/isFormEditable", false);
				}

				// Manage Visibility of Save Payments and Close Button
				Utility._manageSavePaymentsNCloseButtonVisibility(this, oRole);
			}

			//If Accessed from Run Report
			if (this.viaClaimReport || this.viaClaimofn) {
				this.AppModel.setProperty("/exitFullScreen", false);
				this.AppModel.setProperty("/showRetractButton", false);
				this.AppModel.setProperty("/showWithdrawButton", false);
				this.AppModel.setProperty("/showEditButtonApproved", false);
				this.AppModel.setProperty("/showDeleteButton", false);
				this.AppModel.setProperty("/showCloseButton", false);
			}
			var oEnddate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/END_DATE");
			if (new Date() < oEnddate) {
				this.AppModel.setProperty("/showCloseButton", false);
			}

		},

		fnHandlechangeRequest: function () {
			var oHistory = this.AppModel.getProperty("/oRequestHistory");
			var oStatus = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_STATUS");
			if (oHistory && oHistory.length > 0 && oStatus === "38") {
				var sValid = false,
					oData = this.AppModel.getProperty("/oRequestHistory");

				if (oData.length > 1) {
					for (let i = 0; i < oData.length; i++) {
						var request = oData[i];
						if (!(request.requestStatusCode === "38" || request.requestStatusCode === "49" || request.requestStatusCode === "35" || request.requestStatusCode ===
								"36" || request.requestStatusCode === "37" || request.requestStatusCode === "41")) {
							sValid = true;
						}
					}
					if (sValid) {
						this.AppModel.setProperty("/showWithdrawButton", false);
						this.AppModel.setProperty("/showEditButtonApproved", false);
						this.AppModel.setProperty("/showCloseButton", false);
						this.AppModel.setProperty("/showSavePayments", false);
						this.AppModel.setProperty("/showChangeReqMessage", true);
					}
				}
			}
		},

		_fnFetchUserDetailFromChrsJobInfo: function (nusNetId, concurrentStaffId, requestData) {
			var that = this,
				sfilters;
			var CwsSrvModel = this.oOwnerComponent.getModel("CwsSrvModel");
			var staffNusNetId = (nusNetId) ? nusNetId : this.AppModel.getProperty("/loggedInUserStfNumber");
			if (concurrentStaffId) {
				sfilters = new Filter({
					filters: [new Filter("STF_NUMBER", FilterOperator.EQ, nusNetId),
						new Filter("SF_STF_NUMBER", FilterOperator.EQ, concurrentStaffId)
					],
					and: true
				});
			} else {
				sfilters = new Filter({
					filters: [new Filter("SF_STF_NUMBER", FilterOperator.EQ, nusNetId)]
				});
			}
			CwsSrvModel.read("/UserLookups", {
				filters: [sfilters],
				success: function (oData) {
					if (oData.results.length) {
						if (!that.AppModel.getProperty("/cwsRequest/createCWSRequest/staffList/0/STAFF_FULL_NAME")) {
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/FULL_NM", oData.results[0].FULL_NM);
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/STF_NUMBER", oData.results[0].STF_NUMBER);
						} else {
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/FULL_NM", that.AppModel.getProperty(
								"/cwsRequest/createCWSRequest/staffList/0/STAFF_FULL_NAME"));
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/STF_NUMBER", that.AppModel.getProperty(
								"/cwsRequest/createCWSRequest/staffList/0/STAFF_ID"));
						}
						// user profile info
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/uluPrimary", oData.results[0].ULU_T);
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/uluPrimaryCode", oData.results[0].ULU_C);
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/fdluPrimary", oData.results[0].FDLU_T);
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/fdluPrimaryCode", oData.results[0].FDLU_C);

						var oCode = that.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_TYPE");
						if (oCode === "INT_CWS") {
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/ULU", (requestData.ULU) ? requestData.ULU : "");
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/ULU_T", (requestData.ENG_ULU_T) ? requestData.ENG_ULU_T :
								that.AppModel.getProperty("/cwsRequest/createCWSRequest/ULU"));

							that.AppModel.setProperty("/cwsRequest/createCWSRequest/FDLU", (requestData.FDLU) ? requestData.FDLU : "");
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/FDLU_T", (requestData.ENG_FDLU_T) ? requestData.ENG_FDLU_T :
								that.AppModel.getProperty("/cwsRequest/createCWSRequest/FDLU"));
						} else {
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/FDLU_T", oData.results[0].FDLU_T);
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/FDLU", oData.results[0].FDLU_C);
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/ULU_T", oData.results[0].ULU_T);
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/ULU", oData.results[0].ULU_C);
						}

						that.AppModel.setProperty("/cwsRequest/createCWSRequest/EMP_GP_T", oData.results[0].EMP_GP_T);
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/EMP_GP_C", oData.results[0].EMP_GP_C);
						var oDateFormat = sap.ui.core.format.DateFormat.getInstance({
							pattern: "d MMM, yyyy"
						});
						var dojDate = oDateFormat.format(new Date(oData.results[0].JOIN_DATE));
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/JOIN_DATE", dojDate);
						if (oData.results[0].LEAVING_DATE) {
							var eodDate = oDateFormat.format(new Date(oData.results[0].LEAVING_DATE));
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/LEAVING_DATE", eodDate);
						} else {
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/LEAVING_DATE", null);
						}
						if (staffNusNetId !== that.AppModel.getProperty("/loggedInUserStfNumber")) {
							Services.fetchPhotoOfUser(that, staffNusNetId);
						} else {
							that.AppModel.setProperty("/cwsRequest/createCWSRequest/Photo", that.AppModel.getProperty("/staffPhoto"));
						}
					} else {
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/FULL_NM", '');
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/STF_NUMBER", '');
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/FDLU_T", '');
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/FDLU", '');
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/ULU_T", '');
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/ULU", '');
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/uluSelected", '');
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/uluSelectedCode", '');
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/fdluSelected", '');
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/fdluSelectedCode", '');
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/EMP_GP_T", '');
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/EMP_GP_C", '');
						that.AppModel.setProperty("/cwsRequest/createCWSRequest/JOIN_DATE", '');
					}
				},
				error: function (oError) {

				}
			});
		},

		initializeModel: function (sourceReq, isRetrieve) {
			var that = this;

			if (sourceReq === "NEW") {
				that.AppModel.setProperty("/cwsRequest/createCWSRequest/statusDisplay", "");
				that.AppModel.setProperty("/cwsRequest/createCWSRequest/moduleView", true);
				that.AppModel.setProperty("/cwsRequest/createCWSRequest/weeklyView", false);
				that.AppModel.setProperty("/cwsRequest/createCWSRequest/monthlyView", false);
				that.AppModel.setProperty("/cwsRequest/createCWSRequest/isBankDetailsMaintained", true);
				that.AppModel.setProperty("/claimRequest/statusDisplay", 'Draft');

				var month;
				var year;
				var ulu = this.AppModel.getProperty("/cwsRequest/createCWSRequest/uluSelectedCode");
				var fdlu = this.AppModel.getProperty("/cwsRequest/createCWSRequest/fdluSelectedCode");
				var saveSource = "initialViewLoadSave";

				this.onPressAddPayment();
				if (this.viaRequestorForm) {
					this.runAutoSave = true;
					this._handleAutoSave();
				}
			}
			// Begin of change - clear the run auto save
			else {
				this.runAutoSave = false;
			}
			// End of change
			this.loadDataForDetailsView(sourceReq, isRetrieve);
			//Manage UI controls
			this.manageUIControls(sourceReq);
		},

		loadDataForDetailsView: function (sourceReq, isRetrieve) {
			Utility.retrieveRequestTypes(this, isRetrieve, function () {
				if (sourceReq === "NEW") {
					this.onPressSaveDraftRequest(sourceReq);
				}
			}.bind(this));
			Utility.retrieveLocations(this);
			Utility.retrieveWorkTypes(this);
			Utility.retrieveUnitType(this);
			Utility.retrieveLevyDetails(this, isRetrieve);
			Utility.retrieveRemunerationType(this);
			Utility.retrieveAttachmentTypes(this);
			Utility.retrieveWaivers(this);

			this.populateDurationList("S");
			this.populateUtilizationDays();
		},

		/**
		 * Add Form Layout
		 */
		addPaymentHeaderLayout: function () {
			var vLayout = this.getUIControl("paymentItemVLayout");
			this.paymentHeader = sap.ui.xmlfragment("PaymentHeaderLayout",
				"nus.edu.sg.cwsnedapwrequest.view.fragments.detaillayout.PaymentHeader", this);
			vLayout.addContent(this.itemsHeader);
		},
		/**
		 * Add Form Layout
		 */
		addPaymentsDetailsLayout: function () {
			var vLayout = this.getUIControl("paymentItemVLayout");
			var fragmentId = "PaymentsFormDisplay";
			var fragmentPath = "nus.edu.sg.cwsnedapwrequest.view.fragments.detaillayout.PaymentsFormDisplay";
			this.paymentsForm = sap.ui.xmlfragment(fragmentId, fragmentPath, this);
			vLayout.addContent(this.paymentsForm);
		},
		onSelectDocumentType: function (oEvent) {
			this.changeVState(oEvent);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/attachmentTypeDesc", oEvent.getParameter("value"));
		},
		/**
		 * On Select Request Type
		 */
		onSelectRequestType: function (oEvent) {
			var selectedIndx = oEvent.getParameter("selectedIndex");
			var appModel = this.AppModel;
			appModel.setProperty("/cwsRequest/createCWSRequest/SUB_TYPE", "");

			if (this.AppModel.getProperty("/isRequestType") && selectedIndx !== "CW") {
				return MessageBox.error("Submission only for Consultation Work (CW).");
			} else {
				appModel.setProperty("/cwsRequest/createCWSRequest/REQUEST_TYPE", appModel.getProperty("/requestTypes/" + selectedIndx +
					"/CONFIG_KEY"));
				appModel.setProperty("/cwsRequest/createCWSRequest/REQUEST_TYPE_DESC", appModel.getProperty("/requestTypes/" + selectedIndx +
					"/CONFIG_VALUE"));
				appModel.setProperty("/cwsRequest/createCWSRequest/PROCESS_CODE", appModel.getProperty("/requestTypes/" + selectedIndx +
					"/REFERENCE_VALUE"));

				appModel.setProperty("/cwsRequest/validationRequest/requestTypeVState", ValueState.None);
				appModel.setProperty("/cwsRequest/validationRequest/subTypeVState", ValueState.None);

				Utility.retrieveSubTypes(this);
			}
			this.populateUtilizationDays();
		},

		// onChangeSubType: function () {
		// 	this.lastSuccessRun = new Date();
		// 	this.populateUtilizationDays();
		// 	var ctrl = this.getUIControl("messageSubTypeId");
		// 	ctrl.focus();
		// },

		onSubTypeChange: function (oEvent) {
			var oView = this.getView();
			var sSelectedKey = oEvent.getSource().getSelectedKey();
			this.lastSuccessRun = new Date();
			this.populateUtilizationDays();
			// Conditionally scroll only when ST01 is selected
			if (sSelectedKey === "ST01") {
				var oObjectPageLayout = oView.byId("objPgLyoutDetlScrn"); // adjust ID as needed
				var oFormattedText = oView.byId("messageSubTypeId");

				// Ensure the formatted text is visible
				sap.ui.getCore().applyChanges(); // Applies bindings and DOM updates

				// Ensure it's visible and rendered
				if (oFormattedText.getVisible() && oFormattedText.getDomRef()) {
					// Scroll the control into view
					oFormattedText.getDomRef().scrollIntoView({
						behavior: "smooth",
						block: "start" // Align the top of the element to the top of the scroll container
					});
				}

			}
		},

		onPressNavigateToSelectDates: function (oEvent) {
			this.lastSuccessRun = new Date();
			this.AppModel.setProperty("/errorMessages/valueState/SelectPlanningDateFromCalendar/wbs", "None");
			//disabling the dates for the next dialog of planning calendar
			var aItemData = this.AppModel.getProperty("/cwsRequest/createCWSRequest/EclaimsItemDataDetails");
			var aDisabledDates = [];
			var aAlreadyPushedDisabledDates = [];
			for (var t = 0; t < aItemData.length; t++) {
				var oItem = aItemData[t];
				if (aAlreadyPushedDisabledDates.indexOf(oItem.CLAIM_START_DATE) < 0) {
					aDisabledDates.push({
						"startDate": new Date(oItem.CLAIM_START_DATE),
						"endDate": new Date(oItem.CLAIM_END_DATE)
					});
					aAlreadyPushedDisabledDates.push(oItem.CLAIM_START_DATE);
				}
			}
			this.AppModel.setProperty("/claimRequest/selectedDates", aDisabledDates);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/EclaimsItemDataDates", aDisabledDates);

			this.AppModel.setProperty("/cwsRequest/createCWSRequest/wbs", "");
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/wbsDesc", "");
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/wbsElementCode", "");
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/rateType", "");
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/selectedStartTime", "");
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/selectedEndTime", "");
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/hoursOrUnit", "");

			if (!this._oDateSelectPlanningCalendar) {
				this._oDateSelectPlanningCalendar = sap.ui.xmlfragment(this.createId("fragSelectPlanningCalendarDate"),
					"nus.edu.sg.cwsnedapwrequest.view.fragments.detaillayout.SelectPlanningDateFromCalendar", this);
				this.getView().addDependent(this._oDateSelectPlanningCalendar);
				this._oDateSelectPlanningCalendar.setEscapeHandler(function () {
					return;
				});
				this._oDateSelectPlanningCalendar.open();
			}
		},

		onPressSelectDates: function (oEvent) {
			//Open a Dialog to show the Entire Data
			this.calendarSelectionDialog = sap.ui.xmlfragment("CalendarNTimeSelectionDialog",
				"nus.edu.sg.cwsnedapwrequest.view.fragments.CalendarNTimeSelection", this);
			this.calendarSelectionDialog.addStyleClass("sapUiSizeCompact");
			this.getView().addDependent(this.calendarSelectionDialog);
			this.calendarSelectionDialog.open();
		},
		setMonthForCalendar: function () {
			var claimRequestModel = this.modelAssignment("ClaimRequest");
			var dateObj = new Date(claimRequestModel.getProperty("/month") + "-01");
			claimRequestModel.setProperty("/calendarDate", dateObj);
			this.getUIControl("dateSelectionCalendarId", "CalendarNTimeSelectionDialog").setDate(dateObj);
		},
		/**
		 * On Change Date Function at Detail Screen
		 */
		onChangeDuration: function (oEvent) {
			this.lastSuccessRun = new Date();
			var ovalue = oEvent.getSource().getValue();
			if (isNaN(ovalue)) {
				oEvent.getSource().setValueStateText("Enter valid number");
				oEvent.getSource().setValueState(sap.ui.core.ValueState.Error);
				return;
			} else {
				oEvent.getSource().setValue(parseFloat(ovalue).toFixed(2));
			}

		},

		onChangeDatesNDuration: function (oEvent, key) {
			this.lastSuccessRun = new Date();
			var validationMsg = Validation.validateDatesNDuration(this);
			this.closeMessagePopOver();
			if (validationMsg) {
				var messageElement = {
					"type": "Error",
					"sTitle": "Duration Validation",
					"message": validationMsg
				};
				oEvent.getSource().setValue();
				this.showMessagePopOver(messageElement);
			} else {
				var oNumber = oEvent.getSource().getValue();
				if (key === "DR") {
					if (oNumber) {
						oNumber = oNumber.replace(/\,/g, '');
						oNumber = Math.round(oNumber * 100) / 100;
						oNumber.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
						oEvent.getSource().setValue(oNumber);
						this.AppModel.setProperty("/cwsRequest/createCWSRequest/DURATION_DAYS", oNumber);
					} else {
						oEvent.getSource().setValue();
						this.AppModel.setProperty("/cwsRequest/createCWSRequest/DURATION_DAYS", 0.00);
					}
				}
				var data = this.AppModel.getProperty("/cwsRequest/createCWSRequest");
				this.populateDurationList();
				if (data.START_DATE && data.END_DATE) {
					this.populateUtilizationDays();
				}
			}
		},
		/**
		 * On Change Date - Start Date and End Date
		 */
		onChangeDate: function (oEvent) {
			this.lastSuccessRun = new Date();
			var startDate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/START_DATE");
			var endDate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/END_DATE");
			if (startDate && endDate) {
				if (Formatter.compareDatesNValidate(startDate, endDate)) {
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/startDateDisplay", Formatter.formatDateAsString(startDate,
						"dd/MM/yyyy"));
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/endDateDisplay", Formatter.formatDateAsString(endDate, "dd/MM/yyyy"));
				} else {
					if (oEvent)
						oEvent.getSource().setValue("");
				}
			}
		},
		onEnterDuration: function (oEvent) {
			this.lastSuccessRun = new Date();
			var srcVal = oEvent.getSource().getValue();
			var startDate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/START_DATE");
			var endDate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/END_DATE");
			var message = "";
			if (startDate && endDate && srcVal) {
				var diffDays = Formatter.getDaysDiff(startDate, endDate);
				message = (diffDays < Number(srcVal)) ?
					"Duration entered is greater than the date range.\n Please select valid range or provide correct duration" : "";
			} else {
				message = "Please select dates before providing the Duration";
			}
			if (message) {
				this.showMessageStrip("cwsRequestDialogMStripId", message, "E", "CWSDurationDialog");
				oEvent.getSource().setValue("");
				this.AppModel.setProperty("/duration", "");
			} else {
				this.populateDurationList(startDate, endDate, srcVal);
			}
		},
		/**
		 * Populate Duration List
		 */
		populateDurationList: function (key) {
			var durationSplitList = [];
			var startDate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/START_DATE");
			var endDate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/END_DATE");
			var durationDays = this.AppModel.getProperty("/cwsRequest/createCWSRequest/DURATION_DAYS");

			this.AppModel.setProperty("/durationWarning", "");
			/*if (durationDays && parseFloat(durationDays) > parseFloat(this.getI18n("CwsRequest.DurationDeadline"))) {
				this.AppModel.setProperty("/durationWarning", this.getI18n("CwsRequest.DurationWarning") + " " + this.getI18n(
					"CwsRequest.DurationDeadline") + " " + this.getI18n("CwsRequest.DurationWarning1"));
			}*/

			var oDateFormat = sap.ui.core.format.DateFormat.getInstance({
				pattern: "yyyy-MM-dd"
			});
			var sDate = (startDate) ? oDateFormat.format(new Date(startDate)) : "";
			var eDate = (endDate) ? oDateFormat.format(new Date(endDate)) : "";

			if (sDate && eDate) {
				sDate = new Date(sDate);
				eDate = new Date(eDate);
				var year = sDate.getFullYear();
				var dividend = eDate.getFullYear() - sDate.getFullYear();
				var durationPerYear = Math.trunc((durationDays) / (dividend + 1)); //(duration / dividend);
				var durationElement;
				var splitDates = "";
				var calculatedDuration = 0;
				var db_durationElement;
				var db_durationSplitList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/durationSplitList");
				if (db_durationSplitList && db_durationSplitList.length > 0)
					db_durationSplitList.sort((a, b) => parseInt(a.YEAR) - parseInt(b.YEAR));

				durationSplitList = [];
				while (year <= eDate.getFullYear()) {
					durationElement = {};
					durationElement.YEAR = year + '';

					if (db_durationSplitList && db_durationSplitList.length > 0)
						db_durationElement = Utility._fndurationLoad(db_durationSplitList, durationElement.YEAR);

					if (db_durationElement && db_durationElement.DURATION) {
						durationElement.DURATION = db_durationElement.DURATION;
						durationElement.SPLIT_ID = db_durationElement.SPLIT_ID;
					} else {
						durationElement.DURATION = dividend === 0 ? durationDays : (year > sDate.getFullYear() && year === eDate.getFullYear()) ? (
							durationDays - calculatedDuration).toFixed(2) : durationPerYear.toFixed(2);
					}
					calculatedDuration += Number(durationElement.DURATION);
					splitDates = Formatter.splitDates(sDate, eDate, year);
					durationElement.START_DATE = splitDates.startDate;
					durationElement.END_DATE = splitDates.endDate;
					// durationElement.TOTAL_UTILIZATION_YR = durationElement.DURATION;
					durationSplitList.push(durationElement);
					year++;
				}

				// if (durationSplitList && durationSplitList.length > 0 && key === "S") {
				// 	Utility._fndurationLoad();
				// } else {}
			}
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/durationSplitList", durationSplitList);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/DURATION_DAYS", durationDays);
			this.populatePaymentYearList();
		},
		/**
		 * Populate Payment Year List
		 */
		populatePaymentYearList: function () {
			var durationList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/durationSplitList");
			var paymentYearList = [];
			jQuery.sap.each(durationList, function (d, durationElement) {
				paymentYearList.push({
					"year": durationElement.YEAR
				})
			}.bind(this));
			paymentYearList.push({
				"year": "ALL"
			});
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/paymentYearList", paymentYearList);
			this.AppModel.refresh(true);
		},
		/**
		 * Populate  Total Utilization (by Year)
		 */
		populateUtilizationDays: function (oEvent) {
			if (oEvent) {
				// update Duration days
				var oInput = oEvent.getSource();
				var iValue = parseFloat(oInput.getValue());
				var oCont = this.AppModel.getProperty("/cwsRequest/createCWSRequest/durationSplitList");
				var sumofAbove = 0;
				var oPath = oEvent.getSource().getBindingContext("AppModel").getPath();
				var oIndex = Number(oPath.replace(/^\D+/g, ""));
				var durationDays = this.AppModel.getProperty("/cwsRequest/createCWSRequest/DURATION_DAYS");

				for (var i = 0; i < oIndex; i++) {
					sumofAbove += Number(oCont[i].DURATION);
				}
				if (durationDays >= iValue) {
					if (oCont.length === 1) {
						var oInvalue = oCont[oIndex].DURATION;
						oInput.setValue(parseFloat(oInvalue).toFixed(2));
					} else {
						var changedDuration = parseFloat(iValue.toFixed(2));
						var originalDuration = parseFloat(oCont[oIndex].DURATION);
						var diff = changedDuration - originalDuration;
						oCont[oIndex].DURATION = changedDuration.toFixed(2);

						var remainingDuration = durationDays - originalDuration;
						var remainingCount = oCont.length - 1;
						var equalValue = remainingDuration / remainingCount;

						// Adjust the duration for each object in oCont except the changed object
						for (var p = 0; p < oCont.length; p++) {
							if (p !== oIndex) {
								var durationDiff = parseFloat(oCont[p].DURATION) - equalValue;
								oCont[p].DURATION = equalValue.toFixed(2);
								diff += durationDiff; // Track the total difference
							}
						}

						// Adjust the duration for the changed object based on the total difference
						oCont[oIndex].DURATION = (originalDuration + diff).toFixed(2);
						oInput.setValue(iValue.toFixed(2));
					}
				} else {
					var aValidation = [];
					aValidation.push(Validation._formatMessageList("Error", "Duration Error", this.getI18n("CwsRequest.basicinfo.Duration")));
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", aValidation);
					this.onPressErrorMessages();
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/durationSplitList", this.ocwsRequest.durationSplitList);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/DURATION_DAYS", this.ocwsRequest.DURATION_DAYS);
				}
			}
			this.AppModel.setProperty("/durationState", "None");
			var durationList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/durationSplitList");
			var utilizationList = [];
			jQuery.sap.each(durationList, function (d, durationElement) {
				utilizationList.push({
					"year": durationElement.YEAR,
					"days": durationElement.DURATION
				})
			}.bind(this));
			var utilizationListHeader = {
				"staffId": this.AppModel.getProperty("/cwsRequest/createCWSRequest/STAFF_ID"),
				"draftId": this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID"),
				"requestId": this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_ID"),
				"aliasRole": this.AppModel.getProperty("/userRole"),
				"processCode": this.AppModel.getProperty("/cwsRequest/createCWSRequest/PROCESS_CODE"),
				"requestorGrp": this.AppModel.getProperty("/userRole"),
				"duration": utilizationList,
				"requestType": this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_TYPE"),
				"subType": this.AppModel.getProperty("/cwsRequest/createCWSRequest/SUB_TYPE")
			};

			if (this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_TYPE") || this.AppModel.getProperty(
					"/cwsRequest/createCWSRequest/SUB_TYPE")) {
				var sUrl = Config.dbOperations.utilizationDays;
				var oHeaders = Formatter._amendHeaderToken(this);
				var utilizationModel = new JSONModel();
				utilizationModel.loadData(sUrl, JSON.stringify(utilizationListHeader), null, "POST", null, null, oHeaders);
				utilizationModel.attachRequestCompleted(function (oResponse) {
					this._fnupdateDurationDays(oResponse.getSource().getData());
				}.bind(this));
			}

		},
		/**
		 * Manage the Duration List and also the Warning display in this method
		 */
		_fnupdateDurationDays: function (odata) {
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/totalUtilization", odata);
			var durationDays = this.AppModel.getProperty("/cwsRequest/createCWSRequest/DURATION_DAYS");
			var durationList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/durationSplitList");
			if (odata.duration && durationList) {
				jQuery.sap.each(durationList, function (d, durationElement) {
					durationElement.TOTAL_UTILIZATION_YR = parseFloat(odata.duration[d].totalDays).toFixed(2);
				});
			}
			var tempWarningMsg = "";
			if (odata.isBreached && odata.maximumDays) {
				//Default 15 days breach message here.
				tempWarningMsg = this.getI18n("CwsRequest.DurationWarningTeachingMsg15") + " " + odata.maximumDays +
					" " + this.getI18n("CwsRequest.DurationWarningTeachingMsg151") + " " + this.getI18n("CwsRequest.DurationWarningTeachingMsg152");
				//Manage display of Messages in various scenarios
				if (odata.isCwSubTypeTeaching) {

					tempWarningMsg = this.getI18n("CwsRequest.DurationWarningTeachingMsg52") + this.getI18n(
							"CwsRequest.DurationWarningTeachingMsg521") + " " + odata.origMaxDays + " " +
						this.getI18n("CwsRequest.DurationWarningTeachingMsg522") + this.getI18n("CwsRequest.DurationWarningTeachingMsg523") +
						" " + odata.maximumDays + " " + this.getI18n("CwsRequest.DurationWarningTeachingMsg524") +
						this.getI18n("CwsRequest.DurationWarningTeachingMsg525");

				} else if (odata.maximumDays === "52") {
					//Modify Message 2 here
					tempWarningMsg = this.getI18n("CwsRequest.DurationWarningMsg52") + " " + odata.maximumDays + " " +
						this.getI18n("CwsRequest.DurationWarningMsg521") + this.getI18n("CwsRequest.DurationWarningMsg522") +
						" " + odata.maximumDays + " " + this.getI18n("CwsRequest.DurationWarningMsg523") + this.getI18n(
							"CwsRequest.DurationWarningMsg524");
				}
			}
			this.AppModel.setProperty("/durationWarning", tempWarningMsg);
		},

		onChangeofUnit: function (oEvent) {
			this.lastSuccessRun = new Date();
			var unit = oEvent.getSource().getValue();
			var sPath = oEvent.getSource().getBindingContext("AppModel").getPath();
			var is_disc = this.AppModel.getProperty(sPath + "/IS_DISCREPENCY");
			if (is_disc) {
				var Amount = this.AppModel.getProperty(sPath + "/DISC_RATETYPE_AMOUNT");
			} else {
				Amount = this.AppModel.getProperty(sPath + "/RATE_TYPE_AMOUNT");
			}

			var totalAmount = unit * Amount;
			this.AppModel.setProperty(sPath + "/TOTAL_AMOUNT", totalAmount);
		},
		handleFileTypeMismatch: function (oEvent) {
			var uploadSet = this.getUIControl("UploadSet");
			uploadSet.removeItem();
		},
		/**
		 * Close Claim Type Dialog
		 */
		closeCalendarSelectionDialog: function () {
			if (this.calendarSelectionDialog) {
				this.calendarSelectionDialog.destroy(true);
			}
		},

		handleRemoveSelection: function () {
			this.getUIControl("dateSelectionCalendarId", "CalendarNTimeSelectionDialog").removeAllSelectedDates();
			this.modelAssignment("ClaimRequest").setProperty("/selectedClaimDates", []);
		},
		/**
		 * On Post Feed Comment
		 */
		onPostComment: function (oEvent) {
			this.lastSuccessRun = new Date();
			var aRemarksData = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REMARKS");
			// create new entry
			var sValue = this.AppModel.getProperty("/postRemarks");
			if (sValue) {
				sValue = sValue.trim();
				var sDate = Formatter.formatDateAsString(new Date(), "yyyy-MM-dd hh:MM:ss");
				var displayDate = Formatter.formatDateAsString(sDate, "dd/MM/yyyy hh:MM:ss");
				var oEntry = {
					"ID": "",
					"NUSNET_ID": this.AppModel.getProperty("/loggedInUserId"),
					"STAFF_ID": this.AppModel.getProperty("/loggedInUserStfNumber"),
					"STAFF_NAME": this.AppModel.getProperty("/staffInfo/FULL_NM"), //this.AppModel.getProperty("/loggedInUserInfo/displayName"),
					"REMARKS": sValue,
					"REMARKS_UPDATE_ON": sDate,
					"commentDisplayDate": displayDate,
					"STAFF_USER_TYPE": this.AppModel.getProperty("/cwsRequest/createCWSRequest/totalUtilization/aliasRole"),
					// "staffPhoto": this.AppModel.getProperty("/oImageRemark"),
					"oVisible": true
				};
				aRemarksData = (aRemarksData instanceof Array) ? aRemarksData : [];
				aRemarksData.unshift(oEntry);
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/REMARKS", aRemarksData);
				this.AppModel.setProperty("/postRemarks", "");
			} else {
				this.AppModel.setProperty("/postRemarks", "");
			}
		},

		validation: function () {
			this.validateDatesOverlap();
		},

		onPressEdit: function (key) {
			var CwsSrvModel = this.oOwnerComponent.getModel("CwsSrvModel");
			if (this.taskId) {
				var filters = Utility._generateFilter("TASK_INST_ID", [this.taskId]);
				Services._readDataUsingOdataModel("/TaskDetailss", CwsSrvModel, this, filters, function (oData) {
					var oData = oData.results;
					if (oData.length > 0) {
						var oMsg = this._fnshowTaskError(oData[0]);
						if (oMsg && oMsg !== "view") {
							Utility._fnErrorDialog(this, oMsg, function () {
								Utility._fnCrossAppNavigationToInbox();
							}.bind(this));
						} else {
							this._fnEditOHRSSrequest(key);
						}
					}
				}.bind(this));
			} else {
				this._fnEditOHRSSrequest(key);
			}
		},

		_fnEditOHRSSrequest: function (key) {
			this.lastSuccessRun = new Date();
			this.AppModel.setProperty("/oEditKey", key);
			this.ocwsRequest = $.extend(true, {}, this.AppModel.getProperty("/cwsRequest/createCWSRequest"));
			this.AppModel.setProperty("/showEditButton", false);
			this.AppModel.setProperty("/showUpdateButton", true);
			this.AppModel.setProperty("/showCancelButton", true);
			this.AppModel.setProperty("/showRejectButton", false);
			this.AppModel.setProperty("/showApproveButton", false);
			this.AppModel.setProperty("/isFormEditable", true);
		},

		onPressCancel: function (oEvent) {
			this.lastSuccessRun = new Date();
			if (oEvent) {
				this.AppModel.setProperty("/cwsRequest/createCWSRequest", this.ocwsRequest);
				this.AppModel.refresh(true);
			}
			this.ocwsRequest = "";
			if (this.AppModel.getProperty("/oEditKey") === "A") {
				this.AppModel.setProperty("/showEditButton", true);
				this.AppModel.setProperty("/showRejectButton", true);
				this.AppModel.setProperty("/showApproveButton", true);
			} else {
				this.AppModel.setProperty("/showEditButtonApproved", true);
				this.AppModel.setProperty("/oReceivedPay", true);
				this.AppModel.setProperty("/showWithdrawButton", true);
			}

			var requestData = this.AppModel.getProperty("/cwsRequest/createCWSRequest");
			//Handle Save Payments and Close Button
			Utility._handleVisibilityOnlyWithAmount(requestData, this, true);

			if ((this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_STATUS") === "35" || this.AppModel.getProperty(
						"/cwsRequest/createCWSRequest/REQUEST_STATUS") === "36" ||
					this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_STATUS") === "37")) {
				this.AppModel.setProperty("/showRejectButton", false);
				this.AppModel.setProperty("/showApproveButton", false);
			}
			this.AppModel.setProperty("/showUpdateButton", false);
			this.AppModel.setProperty("/showCancelButton", false);
			this.AppModel.setProperty(
				"/isFormEditable", false);
		},

		onPressEditApprovedRequest: function (key) {
			this.lastSuccessRun = new Date();
			var validationResponse = Validation.validateOnEditApprovedRequests(this);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", validationResponse.messageList);
			var errorList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages");

			if (errorList.length === 0) {
				this.AppModel.setProperty("/oEditKey", key);
				this.ocwsRequest = $.extend(true, {}, this.AppModel.getProperty("/cwsRequest/createCWSRequest"));
				this.AppModel.setProperty("/showEditButtonApproved", false);
				this.AppModel.setProperty("/isFormEditable", true);
				this.AppModel.setProperty("/showUpdateButton", true);
				this.AppModel.setProperty("/showCancelButton", true);
				this.AppModel.setProperty("/oReceivedPay", false);
				this.AppModel.setProperty("/showCloseButton", false);
				this.AppModel.setProperty("/showSavePayments", false);
				this.AppModel.setProperty("/showWithdrawButton", false);
				this.AppModel.setProperty("/isEditRequestPressed", true);
			} else {
				this.onPressErrorMessages();
			}
		},

		/**
		 * On Press Edit Approved Request
		 */
		onPressEditApprovedRequestOld: function (key) {
			this.lastSuccessRun = new Date();
			// var sValid = true,
			// 	oPayload = this.AppModel.getProperty("/oRequestHistory");
			var validationResponse = Validation.validateOnEditApprovedRequests(this);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", validationResponse.messageList);
			var errorList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages");

			if (errorList.length === 0) {
				this.AppModel.setProperty("/oEditKey", key);
				this.ocwsRequest = $.extend(true, {}, this.AppModel.getProperty("/cwsRequest/createCWSRequest"));
				this.AppModel.setProperty("/showEditButtonApproved", false);
				this.AppModel.setProperty("/isFormEditable", true);
				this.AppModel.setProperty("/showUpdateButton", true);
				this.AppModel.setProperty("/showCancelButton", true);
				this.AppModel.setProperty("/oReceivedPay", false);
				this.AppModel.setProperty("/showCloseButton", false);
				this.AppModel.setProperty("/showSavePayments", false);
				this.AppModel.setProperty("/showWithdrawButton", false);
				this.AppModel.setProperty("/isEditRequestPressed", true);
			} else {
				this.onPressErrorMessages();
			}

			// if (oPayload.length > 1) {
			// 	for (let i = 0; i < oPayload.length; i++) {
			// 		var request = oPayload[i];
			// 		// Check if the requestStatus contains the word "Pending"
			// 		if (request.requestStatus.includes("Pending")) {
			// 			sValid = false;
			// 		}
			// 	}
			// }
			if (!sValid) {
				MessageBox.error("Change Request is already pending against " + this.AppModel.getProperty(
					"/cwsRequest/createCWSRequest/REQUEST_ID"));
			} else {
				//Validate the Received Payments before Editing

				var data = this.AppModel.getProperty("/cwsRequest/createCWSRequest");
				if (data.receivedPaymentList.length > 0) {
					var validationResponse = Validation.validateUpdateReceivables(this);
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", validationResponse.messageList);
					var errorList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages");

					if (errorList.length === 0) {
						var aSaveObj = this.getSaveObject('Update Receivables');
						this.persistentOperationCalled(aSaveObj);
					} else {
						this.onPressErrorMessages();
					}
				} else {
					var aValidation = [];
					aValidation.push(Validation._formatMessageList("Error", "Save Payment Error", this.getI18n("CwsRequest.businesspayment.Message")));
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", aValidation);
					this.onPressErrorMessages();
					// MessageBox.error(this.getI18n("CwsRequest.businesspayment.Message"));
				}

				this.AppModel.setProperty("/oEditKey", key);
				this.ocwsRequest = $.extend(true, {}, this.AppModel.getProperty("/cwsRequest/createCWSRequest"));
				this.AppModel.setProperty("/showEditButtonApproved", false);
				this.AppModel.setProperty("/isFormEditable", true);
				this.AppModel.setProperty("/showUpdateButton", true);
				this.AppModel.setProperty("/showCancelButton", true);
				this.AppModel.setProperty("/oReceivedPay", false);
				this.AppModel.setProperty("/showCloseButton", false);
				this.AppModel.setProperty("/showSavePayments", false);
				this.AppModel.setProperty("/showWithdrawButton", false);
				this.AppModel.setProperty("/isEditRequestPressed", true);
			}
		},

		onPressSave: function (oEvent) {
			this.lastSuccessRun = new Date();
			var sKey = oEvent.getSource().getText();
			var oUpdate = sKey === 'Update' ? 'UPDATE' : 'RESUBMIT';
			var validationResponse = Validation.validateCwsRequest(this, oUpdate);
			var data = this.AppModel.getProperty("/cwsRequest/createCWSRequest/attachmentList");
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", validationResponse.messageList);
			var errorList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages");
			if (oUpdate === "RESUBMIT" && this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_STATUS") !== "38") {
				oUpdate = "R_RESUBMIT";
			}
			var aSaveObj = this.getSaveObject(oUpdate);
			var oData = this.ocwsRequest;
			var skipFields = ["ACTION_CODE", "AGREED_AMOUNT", "AGREED_CURRENCY", "AMOUNT", "CURRENCY", "isReceivedPaymentUpdate",
				"isUpdateReqd", "ROLE", "SUBMISSION_TYPE"
			];
			var isValid = this.compareJSONObjects(aSaveObj, oData, skipFields);
			if (isValid) {
				MessageBox.error("Please make some changes to Re-Submit.");
			} else {
				if (!data || data.results.length === 0) {
					this.AppModel.setProperty("/cwsRequest/validationRequest/cbDoctypeVState", ValueState.Error);
					this.AppModel.setProperty("/cwsRequest/validationRequest/cbDoctypeVStateText", this.getI18n(
						"CwsRequest.AttachmnentType.Message"));
					return;
				} else {
					this.AppModel.setProperty("/cwsRequest/validationRequest/cbDoctypeVState", ValueState.None);
				}

				if ((oUpdate === "RESUBMIT" || oUpdate === "R_RESUBMIT") && errorList.length === 0) {
					this.confirmOnActionSubmit(this.getI18n("CwsRequest.Submit.Declaration"), "I", function () {
						this.onPostComment();
						this.showBusyIndicator();
						this.persistentOperationCalled(aSaveObj);
					}.bind(this));
				} else {
					if (errorList.length === 0) {
						this.onPostComment();
						this.persistentOperationCalled(aSaveObj);
					}
				}
			}

			if (errorList.length > 0) { //Show Error Messages 
				this.onPressErrorMessages();
			}
		},

		compareJSONObjects: function (obj1, obj2, fieldsToSkip) {
			var str1 = JSON.stringify(obj1);
			var str2 = JSON.stringify(obj2);
			var parsedObj1 = JSON.parse(str1);
			var parsedObj2 = JSON.parse(str2);
			this.removeFields(parsedObj1, fieldsToSkip);
			this.removeFields(parsedObj2, fieldsToSkip);
			return JSON.stringify(parsedObj1) === JSON.stringify(parsedObj2);
		},

		removeFields: function (obj, fieldsToSkip) {
			if (!Array.isArray(fieldsToSkip)) {
				return;
			}
			fieldsToSkip.forEach(function (field) {
				delete obj[field];
			});
		},
		onPressSaveDraftRequest: function (saveSource, sourceReq, unlockSent) {
			var saveOrSubmit = 'Save';
			var aSaveObj = this.getSaveObject(saveOrSubmit);
			this.onPostComment();
			this.persistentOperationCalled(aSaveObj);
		},

		onPressClose: function () {
			this.lastSuccessRun = new Date();
			var oState = "",
				sValid = true,
				oPayload = this.AppModel.getProperty("/oRequestHistory");
			if (oPayload.length > 1) {
				for (let i = 0; i < oPayload.length; i++) {
					var request = oPayload[i];
					// Check if the requestStatus contains the word "Pending"
					if (request.requestStatus.includes("Pending")) {
						sValid = false;
					}
				}
			}

			if (!sValid) {
				MessageBox.error("Change Request is already pending against " + aSaveObj.REQUEST_ID);
				return;
			}

			// if (aSaveObj.AGREED_AMOUNT !== aSaveObj.AMOUNT) {
			// 	MessageBox.error(this.getI18n("CwsRequest.inValidAmount1") + this.getI18n("CwsRequest.inValidAmount2"));
			// 	return;
			// }
			// oState = oState ? oState : "I";
			this.confirmOnActionClose(this.getI18n("CwsRequest.Close"), "I", function () {
					// var oUpdate = 'CLOSE';
					// this.AppModel.setProperty("/cwsRequest/createCWSRequest/SUBMISSION_TYPE", "");
					// var oEnddate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/END_DATE");
					var aSaveObj = this.getSaveObject("CLOSE");
					this.showBusyIndicator();
					this.onPostComment();
					this.persistentOperationCalled(aSaveObj);
				}.bind(this),
				function () {
					// this.showBusyIndicator();
					this.onPostComment();
					this.onPressSaveReceivedPayments();
				}.bind(this));

		},

		onPressRetract: function () {
			var oUpdate = 'RETRACT';
			// this.AppModel.setProperty("/cwsRequest/createCWSRequest/SUBMISSION_TYPE", "");
			this.confirmOnAction(this.getI18n("CwsRequest.Retract"), "I", function () {
				this.showBusyIndicator();
				var aSaveObj = this.getSaveObject(oUpdate);
				this.onPostComment();
				this.persistentOperationCalled(aSaveObj);
			}.bind(this));
		},

		onPressWithdraw: function () {
			var oUpdate = 'WITHDRAW';
			var data = this.AppModel.getProperty("/cwsRequest/createCWSRequest");
			var receivedAmt = 0;
			if (data.receivedPaymentList.length > 0) {
				jQuery.sap.each(data.receivedPaymentList, function (i, receivedPayment) {
					if (receivedPayment.PAYMENT_REQ_STATUS !== "64") {
						receivedAmt += parseFloat(receivedPayment.AMOUNT);
					}
				});
			}

			if ((receivedAmt > 0) /*&& (oRequestAmount !== oPaidAmount)*/ ) {
				MessageBox.error(this.getI18n("CwsRequest.withdrawInvalidAmount"));
				return;
			}

			// this.AppModel.setProperty("/cwsRequest/createCWSRequest/SUBMISSION_TYPE", "D");
			this.confirmOnAction(this.getI18n("CwsRequest.Withdraw"), "I", function () {
				this.showBusyIndicator();
				var aSaveObj = this.getSaveObject(oUpdate);
				this.onPostComment();
				this.persistentOperationCalled(aSaveObj);
			}.bind(this));
		},
		/**
		 * On Press Validate and Submit the Request
		 */
		onPressSubmit: function () {
			var userRole = this.AppModel.getProperty("/userRole");
			var validationResponse = Validation.validateCwsRequest(this);
			var oView = this.getView();
			var data = this.AppModel.getProperty("/cwsRequest/createCWSRequest/attachmentList");
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", validationResponse.messageList);
			var errorList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages");
			if (!data || data.results.length === 0) {
				this.AppModel.setProperty("/cwsRequest/validationRequest/cbDoctypeVState", ValueState.Error);
				this.AppModel.setProperty("/cwsRequest/validationRequest/cbDoctypeVStateText", this.getI18n(
					"CwsRequest.AttachmnentType.Message"));
			} else {
				this.AppModel.setProperty("/cwsRequest/validationRequest/cbDoctypeVState", ValueState.None);
			}

			var oAutoDeptAdmin = false;
			var data = this.AppModel.getProperty("/staffInfo/inboxApproverMatrix");
			var oLoginuser = this.AppModel.getProperty("/loggedInUserStfNumber");
			var oStaffid = this.AppModel.getProperty("/cwsRequest/createCWSRequest/STAFF_ID");
			oStaffid = oStaffid ? oStaffid : oLoginuser;
			if (oLoginuser === oStaffid) {
				oAutoDeptAdmin = data.some(item => item.STAFF_USER_GRP === this.getI18n("CwsRequest.DepAdmin")) && data.some(item => item.STAFF_USER_GRP ===
					this.getI18n("CwsRequest.AutoApproval"));
			}
			if (oAutoDeptAdmin) {
				// this.showMessageStrip("cwsRequestDialogMStripId","", "E","NewRequestTypeSelectionDialog");
				// return;
				var aValidation = [];
				aValidation.push(Validation._formatMessageList("Error", "Submission Error",
					this.getI18n("CwsRequest.AutoApproval.Validation")));
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", aValidation);
				this.onPressErrorMessages();
			}
			var sProcessCode = this.AppModel.getProperty("/cwsRequest/createCWSRequest/PROCESS_CODE"),
				bAutoApproval = data.some(item => item.PROCESS_CODE === sProcessCode && item.STAFF_USER_GRP ===
					this.getI18n("CwsRequest.AutoApproval"));
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/OFFLINE_APPROVAL", bAutoApproval === true ? 'Y' : '');
			this.AppModel.setProperty("/isAutoApproval", bAutoApproval);
			var bBreached = this.AppModel.getProperty("/cwsRequest/createCWSRequest/totalUtilization/isBreached"),
				oNewRemarksComment = (this.AppModel.getProperty("/cwsRequest/createCWSRequest/REMARKS")) ? this.AppModel.getProperty(
					"/cwsRequest/createCWSRequest/REMARKS").find(oItem => {
					return oItem.ID === "";
				}) : "";
			if (bBreached && !oNewRemarksComment) {
				MessageBox.error(this.getI18n("CwsRequest.TotalUtilizationErr.Msg"));
			} else {
				if (errorList.length === 0) {
					this.confirmOnActionSubmit(this.getI18n("CwsRequest.Submit.Declaration"), "I", function () {
						this.showBusyIndicator();
						var aSaveObj = this.getSaveObject('Submit');
						this.onPostComment();
						this.persistentOperationCalled(aSaveObj);
					}.bind(this));
				} else {
					this.onPressErrorMessages();
				}
			}
		},
		onPressApprove: function () {
			var CwsSrvModel = this.oOwnerComponent.getModel("CwsSrvModel");
			var filters = Utility._generateFilter("TASK_INST_ID", [this.taskId]);
			Services._readDataUsingOdataModel("/TaskDetailss", CwsSrvModel, this, filters, function (oData) {
				var oData = oData.results;
				if (oData.length > 0) {
					var oMsg = this._fnshowTaskError(oData[0]);
					if (oMsg && oMsg !== "view") {
						Utility._fnErrorDialog(this, oMsg, function () {
							Utility._fnCrossAppNavigationToInbox();
						}.bind(this));
					} else {

						this._fnApproveRequest();

					}
				}
			}.bind(this));
		},

		_fnApproveRequest: function () {
			var validationAttachment = [];
			var finalObj = [];
			var data = this.AppModel.getProperty("/cwsRequest/createCWSRequest/attachmentList");
			if (!data || data.results.length === 0) {
				var messageElement = {
					"type": "Error",
					"sTitle": "Error",
					"active": false,
					"message": "No attachment found, Kindly reject and resubmit the request."
				};

				validationAttachment.push(messageElement);
				if (validationAttachment.length > 0) {
					finalObj = validationAttachment;
				}
			}

			this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", finalObj);
			var errorList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages");

			if (errorList.length === 0) {
				this.confirmOnAction("Do you want to Approve?", "I", function () {
					this.onPostComment();
					this.showBusyIndicator();
					var aSaveObj = this.getSaveObject('Approve');
					this.persistentOperationCalled(aSaveObj);
				}.bind(this));
			} else {
				this.onPressErrorMessages();
			}

		},
		/**
		 * Method to Save Received Payments
		 */
		onPressSaveReceivedPayments: function () {
			var data = this.AppModel.getProperty("/cwsRequest/createCWSRequest");
			if (data.receivedPaymentList.length > 0) {
				var validationResponse = Validation.validateUpdateReceivables(this);
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", validationResponse.messageList);
				// Begin of change - 3/4/2025
				var sTotalReceivedPayment = 0;
				data.receivedPaymentList.forEach(oItem => {
					if (oItem.PAYMENT_REQ_STATUS !== "64" && oItem.AMOUNT) {
						sTotalReceivedPayment += parseInt(oItem.AMOUNT);
					}
				});
				//Selected Received Payment
				// var oReceivedPayment = data.receivedPaymentList.find(oItem => {
				// 	return oItem.PAYMENT_ID === undefined;
				// });
				var oReceivedPayment = this.selectedReceivedPayment;
				if (oReceivedPayment) {
					if (!oReceivedPayment.DESCRIPTION && /*!oReceivedPayment.PAYMENT_ID &&*/ oReceivedPayment.REMUNERATION_TYPE === 'RMN04' &&
						sTotalReceivedPayment < parseInt(data.AGREED_AMOUNT)) {
						// (!(parseInt(data.AGREED_AMOUNT) <= sTotalReceivedPayment))) {
						MessageBox.information(this.getI18n("CwsRequest.ReceivedAmountMismatch.Msg"));
					} else if (oReceivedPayment.PAYMENT_DATE > new Date()) {
						MessageBox.error("Received payment date cannot be greater than today's date.");
					} else {
						var errorList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages");

						if (errorList.length === 0) {
							var aSaveObj = this.getSaveObject('Update Receivables');
							this.persistentOperationCalled(aSaveObj);
						} else {
							this.onPressErrorMessages();
						}
					}
				} else {
					//End of change - 3/4/2025 
					var errorList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages");

					if (errorList.length === 0) {
						var aSaveObj = this.getSaveObject('Update Receivables');
						this.persistentOperationCalled(aSaveObj);
					} else {
						this.onPressErrorMessages();
					}
				}
			} else {
				var aValidation = [];
				aValidation.push(Validation._formatMessageList("Error", "Save Payment Error", this.getI18n("CwsRequest.businesspayment.Message")));
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", aValidation);
				this.onPressErrorMessages();
				// MessageBox.error(this.getI18n("CwsRequest.businesspayment.Message"));
			}
		},

		onAcknowledgedCancel: function () {
			this.aSaveObj = [];
			Utility._handleCloseOpenedFragment(this);
			this.hideBusyIndicator();
		},
		persistentOperationCalled: function (cwsRequest) {
			var oHeaders = Formatter._amendHeaderToken(this);
			cwsRequest = Formatter.parseObjectData(cwsRequest);
			delete(cwsRequest.Photo);
			var that = this;
			//Handle for Save and Submission
			Services.persistCwsRequest(this, oHeaders, cwsRequest, function (response) {
				that.handleAfterPosting(response);
			});
		},
		handleAfterPosting: function (postResponse) {
			this.lastSuccessRun = new Date();
			if (this.autoSaveTrigger) {
				this.autoSaveTrigger.setInterval(0);
			}
			var cwsResponse = (postResponse && postResponse.cwResponse instanceof Array) ? postResponse.cwResponse[0] : postResponse;
			var statusCode = cwsResponse.statusCode;
			var oPayLoad = this.AppModel.getProperty("/cwsRequest/createCWSRequest");
			this.AppModel.setProperty("/isNavigate", false);
			if (cwsResponse.statusCode === "S") {
				//Handle Success Returns 
				this.runAutoSave = true;

				this.AppModel.setProperty("/cwsRequest/createCWSRequest/REMARKS", cwsResponse.REMARKS);
				if (cwsResponse.ACTION_CODE === "SAVE") {
					Utility._rebindAllUISections(this, cwsResponse);
					// this.onStaffphotoLoad();
					this.populateUtilizationDays();
				}

				if (cwsResponse.ACTION_CODE === "SAVE") {
					MessageToast.show("Draft saved");
					localStorage.setItem("New_DraftID", cwsResponse.REQ_UNIQUE_ID);
					this.AppModel.setProperty("/oCopyMode", "");
					this.AppModel.setProperty("/showSubmitButton", true);
					this.AppModel.setProperty("/showDeleteButton", true);
					if (this.AppModel.getProperty("/oSourceCall") === 'onCloseSaveCall') {
						this.runAutoSave = false;
						this._fnClearLocal();
						this.oRouter.navTo("master", {
							layout: "OneColumn"
						}, true);
					}
				}
				if (cwsResponse.ACTION_CODE === "UPDATE") {
					Utility._rebindAllUISections(this, cwsResponse);
					this.populateUtilizationDays();
					this.onPressCancel();
				}

				if (cwsResponse.ACTION_CODE === "UPDATE RECEIVABLES") {
					Utility._rebindAllUISections(this, cwsResponse);
					// MessageToast.show("Data has been updated successfully.");
					// var msg = "Payments saved successfully for Request ID " + cwsResponse.REQUEST_ID;
					Utility._fnInfoDialog(this, this.getI18n("CwsRequest.SavePayments.Msg"),
						function () {
							this._fnClearLocal();
							this.oRouter.navTo("master", {
								layout: "OneColumn"
							}, true);
						}.bind(this));
					// Utility._fnSuccessDialog(this, this.getI18n("CwsRequest.SavePayments.Msg"),
					// 	function () {
					// 		this._fnClearLocal();
					// 		this.oRouter.navTo("master", {
					// 			layout: "OneColumn"
					// 		}, true);
					// 	}.bind(this));
				}

				if (cwsResponse.ACTION_CODE === "UPDATE") {
					MessageToast.show("Data has been updated successfully.");
				} else if (statusCode === "S") {

					if (cwsResponse.TASK_INST_ID) {
						this.unLockstop = false;
						Utility._fnSuccessDialog(this, cwsResponse.message, function () {
							Utility._fnCrossAppNavigationToInbox();
						}.bind(this));

					} else if (cwsResponse.ACTION_CODE === "SUBMIT" || cwsResponse.ACTION_CODE === "RESUBMIT" || cwsResponse.ACTION_CODE ===
						"R_RESUBMIT") {
						var msg = "";
						if (cwsResponse.ACTION_CODE === "RESUBMIT" || cwsResponse.ACTION_CODE === "R_RESUBMIT") {
							this.onPressCancel();
						}

						if (cwsResponse.isReceivedPaymentUpdate) {
							// msg = "Payments saved successfully for Request ID " + cwsResponse.REQUEST_ID;
							msg = "Payments saved successfully for Request ID " + cwsResponse.REQUEST_ID;
						} else {
							msg = "Request ID".concat(" ", cwsResponse.REQUEST_ID, " submitted successfully.");
						}

						Utility._fnSuccessDialog(this, msg,
							function () {
								this._fnClearLocal();
								this.oRouter.navTo("master", {
									layout: "OneColumn"
								}, true);
							}.bind(this));
					} else if (cwsResponse.ACTION_CODE === "WITHDRAW") {
						Utility._fnSuccessDialog(this, cwsResponse.message, function () {
							this._fnClearLocal();
							this.oRouter.navTo("master", {
								layout: "OneColumn"
							}, true);
						}.bind(this));
					} else if (cwsResponse.ACTION_CODE === "RETRACT") {
						Utility._fnSuccessDialog(this, cwsResponse.message, function () {
							localStorage.setItem("New_DraftID", cwsResponse.REQ_UNIQUE_ID);
							this._project = "CwsRequestViews('" + cwsResponse.REQ_UNIQUE_ID + "')";
							this._fnGetCwsRequestData();
						}.bind(this));
					} else if (cwsResponse.ACTION_CODE === "CLOSE") {
						Utility._fnSuccessDialog(this, this.getI18n("CwsRequest.SavePaymentsNClose.Msg"), function () {
							this._fnClearLocal();
							this.oRouter.navTo("master", {
								layout: "OneColumn"
							}, true);
						}.bind(this));
					}
				} else if (statusCode === "E") {
					var sValidation = [];
					sValidation.push(this._formatErrorList("Error", "Error Detail", cwsResponse.message));
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", sValidation);
					this.onPressErrorMessages();
				} else {
					var sValidation = [];
					sValidation.push(this._formatErrorList("Error", "Error Detail", cwsResponse.message));
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", sValidation);
					this.onPressErrorMessages();
				}
			} else { //Handle Error Messages
				this.runAutoSave = false; // stop
				if (statusCode === "W") {
					this.confirmOnAction(cwsResponse.message, "W", function () {
						this.showBusyIndicator();
						// var aSaveObj = this.getSaveObject(oActionCode);
						oPayLoad.isDuplicateCheck = true;
						this.onPostComment();
						this.persistentOperationCalled(oPayLoad);
					}.bind(this));
				} else if (cwsResponse.ERROR_STATE) {
					var sValidation = [];
					sValidation.push(this._formatErrorList("Error", "Error Detail", cwsResponse.validationResults));
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", sValidation);
					this.onPressErrorMessages();
				} else if (cwsResponse.message && cwsResponse.error) {
					var sValidation = [];
					sValidation.push(this._formatErrorList("Error", "Error Detail", cwsResponse.message));
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", sValidation);
					this.onPressErrorMessages();
				} else {
					var oMsg = cwsResponse.message ? cwsResponse.message : "Error Occurred while saving the request.";
					var sValidation = [];
					sValidation.push(this._formatErrorList("Error", "Error Detail", oMsg));
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", sValidation);
					this.onPressErrorMessages();
				}
			}
			if (this.AppModel.getProperty("/userRole") === 'CW_ESS') {
				Utility._handleCloseOpenedFragment(this);
			}
			this.hideBusyIndicator();
		},

		remarksDataRefresh: function (EclaimSrvModel, draftId) {
			var url = '/RemarksDatas';
			EclaimSrvModel.read(url, {
				filters: [new Filter("REFERENCE_ID", FilterOperator.EQ, draftId)],
				success: function (oData) {
					if (oData) {
						this.AppModel.setProperty("/cwsRequest/createCWSRequest/REMARKS", oData.results);
					}
				}.bind(this),
				error: function (oError) {}
			});
		},
		onAcknowledgedSubmit: function () {
			this.showBusyIndicator(); //added to avoid multiple clicking of Submit button in confirmation pop-up
			this.onSubmitBackendCall();
		},

		onPressReject: function () {
			var CwsSrvModel = this.oOwnerComponent.getModel("CwsSrvModel");
			var filters = Utility._generateFilter("TASK_INST_ID", [this.taskId]);
			Services._readDataUsingOdataModel("/TaskDetailss", CwsSrvModel, this, filters, function (oData) {
				var oData = oData.results;
				if (oData.length > 0) {
					var oMsg = this._fnshowTaskError(oData[0]);
					if (oMsg && oMsg !== "view") {
						Utility._fnErrorDialog(this, oMsg, function () {
							Utility._fnCrossAppNavigationToInbox();
						}.bind(this));
					} else {
						this._fnRejection();
					}
				}
			}.bind(this));
		},

		_fnRejection: function () {
			if (!this._oRejectDialog) {
				this._oRejectDialog = sap.ui.xmlfragment(
					"RejectReasonDialog",
					"nus.edu.sg.cwsnedapwrequest.view.fragments.detaillayout.RejectRemarks",
					this
				);
				this.getView().addDependent(this._oRejectDialog);
			}
			this._oRejectDialog.open();
			this.AppModel.setProperty("/oRejectState", "None");
			this.closeMessageStrip("rejectionRemarksDialogId", "RejectReasonDialog");
		},
		onCancelRejectReason: function () {
			this.AppModel.setProperty("/oRejectState", "None");
			var sRejectRemarks = Utility._fnAppModelSetProperty(this, "/rejectionRemarks", "");
			this._oRejectDialog.close();
			this._oRejectDialog.destroy();
			this._oRejectDialog = null;
			this._oRejectDialog = undefined;
		},
		onChangeRejRemarks: function (oEvent) {
			var txt = oEvent.getSource().getValue();
			if (txt.length > 0) {
				this.AppModel.setProperty("/oRejectState", "None");
			}
		},
		onSubmitRejectReason: function () {
			this.showBusyIndicator();
			this.closeMessageStrip("rejectionRemarksDialogId", "RejectReasonDialog");
			var serviceUrl = Config.dbOperations.postClaim;
			var sRejectRemarks = Utility._fnAppModelGetProperty(this, "/rejectionRemarks");
			if (sRejectRemarks.trim().length > 0) {
				var aSaveObj = this.getSaveObject('Reject');
				var aRemarksData = aSaveObj.REMARKS;
				// create new entry
				var sValue = sRejectRemarks.trim();
				var sDate = Formatter.formatDateAsString(new Date(), "yyyy-MM-dd hh:MM:ss");
				var displayDate = Formatter.formatDateAsString(sDate, "dd/MM/yyyy hh:MM:ss");
				var oEntry = {
					"ID": "",
					"NUSNET_ID": this.AppModel.getProperty("/loggedInUserId"),
					"STAFF_ID": this.AppModel.getProperty("/loggedInUserStfNumber"),
					"STAFF_NAME": this.AppModel.getProperty("/staffInfo/FULL_NM"),
					"REMARKS": sValue,
					"REMARKS_UPDATE_ON": sDate,
					"commentDisplayDate": displayDate,
					"STAFF_USER_TYPE": this.AppModel.getProperty("/cwsRequest/createCWSRequest/totalUtilization/aliasRole")
				};

				aRemarksData = (aRemarksData instanceof Array) ? aRemarksData : [];
				aRemarksData.unshift(oEntry);
				aSaveObj.REMARKS = aRemarksData;
				this.persistentOperationCalled(aSaveObj);
			} else {
				this.AppModel.setProperty("/oRejectState", "Error");
				this.hideBusyIndicator();
			}
		},

		getSaveObject: function (saveOrSubmit) {
			var userRole = this.AppModel.getProperty("/userRole");

			$.each(this.AppModel.getProperty("/cwsRequest/createCWSRequest/REMARKS"), function (idx, obj) {
				// delete obj.staffPhoto;
				delete obj.oVisible;
			}.bind(this));

			var saveObject = this.AppModel.getProperty("/cwsRequest/createCWSRequest");
			var oDateFormat = sap.ui.core.format.DateFormat.getInstance({
				pattern: "yyyy-MM-dd"
			});
			var sDate = (saveObject.START_DATE) ? oDateFormat.format(new Date(saveObject.START_DATE)) : "";
			var eDate = (saveObject.END_DATE) ? oDateFormat.format(new Date(saveObject.END_DATE)) : "";
			// debugger
			// var sDate = new Date(saveObject.START_DATE).setHours(0, 0, 0, 0);
			// var eDate = new Date(saveObject.END_DATE).setHours(0, 0, 0, 0);
			// saveObject.START_DATE = new Date(saveObject.START_DATE).toGMTString();
			// saveObject.END_DATE = new Date(saveObject.END_DATE).toGMTString();

			saveObject.START_DATE_STR = sDate;
			saveObject.END_DATE_STR = eDate;
			if (saveObject.paymentList && saveObject.paymentList.length > 0) {
				var sum_Agreed = 0,
					aCurrency = "";
				$.each(saveObject.paymentList, function (key, value) {
					value.SHARES = parseFloat(value.SHARES);
					value.STOCK_OPTION_QNTY = parseFloat(value.STOCK_OPTION_QNTY);
					value.STOCK_QNTY = parseFloat(value.STOCK_QNTY);
					if (value.REMUNERATION_TYPE === "RMN04") {
						var number = parseFloat(value.AMOUNT);
						if (number) { // Added condition to avoid sending null
							sum_Agreed += number;
						}
					}
					aCurrency = value.CURRENCY;
				});
			}

			if (saveObject.receivedPaymentList && saveObject.receivedPaymentList.length > 0) {
				var sum_Received = 0,
					rCurrency = "";
				$.each(saveObject.receivedPaymentList, function (key, value) {
					value.SHARES = parseFloat(value.SHARES);
					value.STOCK_OPTION_QNTY = parseFloat(value.STOCK_OPTION_QNTY);
					value.STOCK_QNTY = parseFloat(value.STOCK_QNTY);
					if (value.REMUNERATION_TYPE === "RMN04") {
						var number = parseFloat(value.AMOUNT);
						if (number) { // Added condition to avoid sending null
							sum_Received += number;
						}
					}
					rCurrency = value.CURRENCY;
					if (saveOrSubmit === "RESUBMIT" && saveObject.REQUEST_STATUS === "38") {
						value.PAYMENT_ID = "";
					}
				});
			}
			saveObject.AGREED_AMOUNT = sum_Agreed;
			saveObject.AGREED_CURRENCY = aCurrency;
			saveObject.AMOUNT = sum_Received;
			saveObject.CURRENCY = rCurrency;

			if (!saveObject.REQUESTOR_GRP || saveOrSubmit.toUpperCase() === 'SAVE' || saveOrSubmit.toUpperCase() === 'SUBMIT' || saveOrSubmit
				.toUpperCase() ===
				'RESUBMIT') {
				if (userRole === "CW_DEPARTMENT_ADMIN" && (saveObject.STAFF_ID !== this.AppModel.getProperty("/loggedInUserStfNumber"))) {
					saveObject.REQUESTOR_GRP = userRole;
					if (!saveObject.STAFF_ID) {
						this.AppModel.setProperty("/cwsRequest/createCWSRequest/STAFF_ID", this.AppModel.getProperty("/loggedInUserStfNumber"));
						this.AppModel.setProperty("/cwsRequest/createCWSRequest/STAFF_NUSNET_ID", this.AppModel.getProperty("/loggedInUserId"));
					}

				} else if (userRole === "CW_DEPARTMENT_ADMIN" && (saveObject.STAFF_ID === this.AppModel.getProperty("/loggedInUserStfNumber"))) {
					saveObject.REQUESTOR_GRP = "CW_ESS";
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/STAFF_ID", this.AppModel.getProperty("/loggedInUserStfNumber"));
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/STAFF_NUSNET_ID", this.AppModel.getProperty("/loggedInUserId"));
				} else if (userRole === "CW_AUTO_APPROVAL") {
					saveObject.REQUESTOR_GRP = userRole;
				} else if (userRole === "CW_OHRSS") { //Workflow changes - Added Request group for OHRSS
					saveObject.REQUESTOR_GRP = userRole;
				} else if (userRole === "CW_ESS") {
					saveObject.REQUESTOR_GRP = userRole;
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/STAFF_ID", this.AppModel.getProperty("/loggedInUserStfNumber"));
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/STAFF_NUSNET_ID", this.AppModel.getProperty("/loggedInUserId"));
				}
			}

			// saveObject.ROLE = this.AppModel.getProperty("/userRole");
			saveObject.ROLE = (this.taskName) ? this.taskName : saveObject.REQUESTOR_GRP;
			saveObject.REMARKS = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REMARKS");
			saveObject.REQUEST_STATUS = (saveOrSubmit.toUpperCase() === 'SUBMIT') ? '32' : (saveOrSubmit.toUpperCase() === 'SAVE') ? '31' :
				saveObject.REQUEST_STATUS;
			saveObject.ACTION_CODE = (saveOrSubmit) ? saveOrSubmit.toUpperCase() : 'SAVE';
			saveObject.TASK_INST_ID = this.taskId;
			saveObject.isUpdateReqd = (saveOrSubmit.toUpperCase() === 'UPDATE') ? true : false;
			saveObject.isReceivedPaymentUpdate = saveOrSubmit === "Update Receivables" ? true : false;
			saveObject.isDuplicateCheck = (saveObject.SUBMISSION_TYPE === "U") ? true : false;
			if (saveOrSubmit.toUpperCase() === "SUBMIT" || saveOrSubmit.toUpperCase() === "RESUBMIT" || saveOrSubmit.toUpperCase() ===
				"R_RESUBMIT") {
				var aInboxAppMatrix = this.AppModel.getProperty("/staffInfo/inboxApproverMatrix"),
					sProcessCode = saveObject.PROCESS_CODE,
					bAutoApproval = aInboxAppMatrix.some(item => item.PROCESS_CODE === sProcessCode && item.STAFF_USER_GRP ===
						this.getI18n("CwsRequest.AutoApproval"));
				saveObject.OFFLINE_APPROVAL = bAutoApproval === true ? 'Y' : '';
			}
			return saveObject;
		},
		onCancelSelectDatesForPlanningClaim: function () {
			if (this.AppModel.getProperty("/cwsRequest/createCWSRequest/selectAllDatesApplied")) {
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/selectAllDates", true);
			} else {
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/selectAllDates", false);
			}
			this._oDateSelectPlanningCalendar.close();
			this._oDateSelectPlanningCalendar.destroy();
			this._oDateSelectPlanningCalendar = undefined;
			this._oDateSelectPlanningCalendar = null;
		},

		onPressSelectAll: function (oEvent) {
			var oCalendar = this.getUIControl("fragSelectPlanningCalendarDate--dateSelectionCalendarId");
			if (oEvent.getSource().getSelected()) {
				oEvent.getSource().setText("Unselect All");
				var dateToAddForSelection = new sap.ui.unified.DateRange();
				var startDate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/minDateMonth");
				var endDate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/maxDateMonth");
				dateToAddForSelection.setProperty("startDate", startDate);
				oCalendar.removeAllSelectedDates();
				oCalendar.addSelectedDate(dateToAddForSelection);
				var noOfDays = endDate.getDate();
				var i;
				for (i = 0; i < noOfDays - 1; i++) {
					var newDateToAddForSelection = new sap.ui.unified.DateRange();
					var newDate = new Date(startDate);
					var nextDate = newDate.getDate() + (i + 1);
					newDate.setDate(nextDate);
					newDateToAddForSelection.setProperty("startDate", newDate);
					oCalendar.addSelectedDate(newDateToAddForSelection);
				}
				// this.AppModel.setProperty("/cwsRequest/createCWSRequest/selectAllDates", true);
			} else {
				oCalendar.removeAllSelectedDates();
				oEvent.getSource().setText("Select All");
			}

		},

		_fnAddToken: function (oControl, sKey, sText) {
			oControl.setTokens([new sap.m.Token({
				text: sText,
				key: sKey
			})]);
		},
		onPressIconComment: function (oEvent) {
			var sPath = oEvent.getSource().getBindingContext("AppModel").getPath();
			var obj = this.AppModel.getProperty(sPath);
			this.AppModel.setProperty("/itemCommentSelectedPath", sPath);
			var oButton = oEvent.getSource(),
				oView = this.getView();

			if (!this._oCommentPopover) {
				this._oCommentPopover = sap.ui.xmlfragment(oView.getId(),
					"nus.edu.sg.claimrequest.view.fragments.detaillayout.ClaimDatesComment", this);
				oView.addDependent(this._oCommentPopover);
			}
			sap.ui.core.Fragment.byId(oView.getId(), "commentShow").setValue(
				obj.REMARKS);
			this._oCommentPopover.openBy(oButton);
		},
		onSaveCommentItem: function () {
			var sPath = this.AppModel.getProperty("/itemCommentSelectedPath");
			var sRemarks = this.getView().byId("commentShow").getValue();
			this.AppModel.setProperty(sPath + "/REMARKS", sRemarks);
			this.AppModel.setProperty("/itemCommentSelectedPath", null);
			this.onCancelCommentItem();
		},
		onCancelCommentItem: function () {
			this.getView().byId("myPopoverForComment").close();
		},
		handleCancelPress1: function () {
			this._pDialog1.close();
		},

		handleCancelPress2: function () {
			this._pDialog2.close();
		},
		onPressOptions: function (oEvent) {
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/sPath", '');
			var sPath = oEvent.getSource().getParent().getBindingContext("AppModel").sPath;
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/sPath", sPath);
			var oButton = oEvent.getSource();
			this.byId("claimActionSheet").openBy(oButton);
		},
		onPressAddAssistance: function (oEvent) {
			this.lastSuccessRun = new Date();
			var asstList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/assistanceList");
			asstList = (asstList && asstList instanceof Array) ? asstList : [];
			asstList.push({
				"STAFF_NAME": "",
				"STAFF_ULU": "",
				"STAFF_FDLU": "",
				"isFdluEnabled": false
			});
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/assistanceList", asstList);
			this.AppModel.refresh(true);
		},
		onPressDeleteAssistance: function (oEvent) {
			this.lastSuccessRun = new Date();
			var sContextPath = oEvent.getSource().getBindingContext("AppModel").getPath();
			var sRemoveRecordIndex = sContextPath.split("/cwsRequest/createCWSRequest/assistanceList/")[1];
			var asstList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/assistanceList");
			asstList.splice(sRemoveRecordIndex, 1);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/assistanceList", asstList);
			this.AppModel.refresh(true);
		},
		onPressAddReceivedPayment: function (oEvent, isDefault) {
			this.lastSuccessRun = new Date();
			this.selectedReceivedPayment = "";
			var receivedPayList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/receivedPaymentList");
			var startDate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/START_DATE"),
				aPaymentList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/CwsPaymentsDetails").results;
			if (startDate) {
				receivedPayList = (receivedPayList && receivedPayList instanceof Array) ? receivedPayList : [];
				if (!isDefault || (isDefault && receivedPayList.length === 0)) {
					receivedPayList.push({
						"YEAR": startDate.getFullYear() + '',
						"REMUNERATION_TYPE": this.getI18n("CwsRequest.Rmn.Monetary"),
						"STOCK_OPTION_QNTY": "",
						"AMOUNT": "",
						"CURRENCY": aPaymentList.find(function (oItem) {
							return oItem.PAYMENT_TYPE === 'A'
						}).CURRENCY, //this.getI18n("CwsRequest.Currency"),
						"BIZ_EXP_CRNCY": aPaymentList.find(function (oItem) {
							return oItem.PAYMENT_TYPE === 'A'
						}).CURRENCY, //this.getI18n("CwsRequest.Currency"),
						"STOCK_QNTY": "",
						"SHARES": "",
						"DESCRIPTION": "",
						"IS_WAIVED": aPaymentList.find(function (oItem) {
							return oItem.PAYMENT_TYPE === 'A'
						}).IS_WAIVED, //"N",
						"PAYMENT_REF_NO": "",
						"PAYMENT_DATE": null,
						"PAYMENT_TYPE": "R",
						"PAYMENT_REQ_STATUS": ""
					});
					this.AppModel.setProperty("/cwsRequest/createCWSRequest/receivedPaymentList", receivedPayList);
					this.AppModel.refresh(true);
				}
			}
		},
		/**
		 * On Press Delete Received Payment List
		 */
		onPressDeleteReceivedPayment: function (oEvent) {
			this.lastSuccessRun = new Date();
			var sPath = oEvent.getSource().getBindingContext("AppModel").getPath();
			var payRecord = this.AppModel.getProperty(sPath);
			MessageBox.confirm(
				this.getI18n("CwsRequest.ReceivedPayment.DeletionMsg"), {
					title: this.getI18n("CwsRequest.CfrmMsg.Title"),
					actions: [this.getI18n("CwsRequest.CfrmMsg.Action.Yes"), this.getI18n("CwsRequest.CfrmMsg.Action.No")],
					emphasizedAction: this.getI18n("CwsRequest.CfrmMsg.Action.Yes"),
					onClose: function (oAction) {
						if (oAction === this.getI18n("CwsRequest.CfrmMsg.Action.Yes")) {
							this.handleRPayDeletion(payRecord.PAYMENT_ID, sPath);
						}
					}.bind(this)
				}
			);
			// if (receivedPayList[sRemoveRecordIndex].CLR_DOC_NO) {
			// 	MessageBox.error("Levy amount already processed, deletion is not possible.")
			// 	return;
			// }
			// var sRemoveRecordIndex = (receivedPayList.length) ? (receivedPayList.length - 1) : 0;
		},
		handleRPayDeletion: function (paymentId, sPath) {
			var aPath = sPath.split("/");
			var sRemoveRecordIndex = aPath[aPath.length - 1];
			var receivedPayList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/receivedPaymentList");
			var requestData = this.AppModel.getProperty("/cwsRequest/createCWSRequest");
			//Perform Deletion from DB
			if (paymentId) {
				var rPayObj = {
					"PAYMENT_ID": paymentId,
					"IS_DELETED": "Y"
				};
				var pEntityPath = "/CwsPaymentss";
				pEntityPath = "/CwsPaymentss(PAYMENT_ID='" + paymentId + "')";
				Services._updateDataUsingOdataModel(pEntityPath, rPayObj, this, function (isSuccess) {
					if (isSuccess) {
						receivedPayList.splice(sRemoveRecordIndex, 1);
						this.AppModel.setProperty("/cwsRequest/createCWSRequest/receivedPaymentList", receivedPayList);
						this.AppModel.refresh(true);
						//Handle the Button visibility on Delete of Received Payment
						Utility._handleVisibilityOnlyWithAmount(requestData, this, true);
					} else {
						MessageBox.error("Error in Deletion");
					}
				}.bind(this));
			} else {
				receivedPayList.splice(sRemoveRecordIndex, 1);
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/receivedPaymentList", receivedPayList);
				this.AppModel.refresh(true);
				// var requestData = this.AppModel.getProperty("/cwsRequest/createCWSRequest");
				//Handle the Button visibility on Delete of Received Payment
				Utility._handleVisibilityOnlyWithAmount(requestData, this, true);
			}
		},
		onEnterAmount: function (oEvent) {
			this.onEnterFormatAmount(oEvent);
			var requestData = this.AppModel.getProperty("/cwsRequest/createCWSRequest");
			var sPath = oEvent.oSource.mBindingInfos.value.binding.getContext().getPath();

			if (sPath.includes("receivedPaymentList")) { //To handle the description validation while saving payments
				this.selectedReceivedPayment = this.AppModel.getProperty(sPath);
			}

			Utility._handleVisibilityOnlyWithAmount(requestData, this, true);
		},
		onChangeWaiver: function (oEvent) {},
		onPressAddPayment: function (oEvent) {
			this.lastSuccessRun = new Date();
			var payList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/paymentList");
			var startDate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/START_DATE");
			if (startDate) {
				payList = (payList && payList instanceof Array) ? payList : [];
				payList.push({
					"YEAR": startDate.getFullYear() + '',
					"REMUNERATION_TYPE": this.getI18n("CwsRequest.Rmn.Monetary"),
					"STOCK_OPTION_QNTY": "",
					"AMOUNT": "",
					"CURRENCY": this.getI18n("CwsRequest.Currency"),
					"BIZ_EXP_CRNCY": this.getI18n("CwsRequest.Currency"),
					"STOCK_QNTY": "",
					"SHARES": "",
					"DESCRIPTION": "",
					"IS_WAIVED": "N",
					"isReceivable": false,
					"PAYMENT_TYPE": "A",
					// Begin of change - CCEV3364 - Remuneration type is RMN04, enable e_waived parameter
					"E_WAIVED": true
						// End of change - CCEV3364
				});
				this.AppModel.setProperty("/cwsRequest/createCWSRequest/paymentList", payList);
				this.AppModel.refresh(true);
			}
		},
		onPressDeletePayment: function (oEvent) {
			this.lastSuccessRun = new Date();
			var payList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/paymentList");
			// Begin of change - Phase 2 Release 2
			// var sRemoveRecordIndex = (payList.length) ? (payList.length - 1) : 0;
			var aPath = oEvent.getSource().getBindingContext("AppModel").getPath().split("/");
			var sRemoveRecordIndex = aPath[aPath.length - 1];
			// End of change - Phase 2 Release 2
			payList.splice(sRemoveRecordIndex, 1);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/paymentList", payList);
			this.AppModel.refresh(true);
		},
		onChangeRemunerationType: function (oEvent) {
			this.lastSuccessRun = new Date();
			var sPath = oEvent.oSource.getBindingContext("AppModel").sPath;
			this.AppModel.setProperty(sPath + "/STOCK_OPTION_QNTY", "");
			this.AppModel.setProperty(sPath + "/AMOUNT", "");
			this.AppModel.setProperty(sPath + "/CURRENCY", "SGD");
			this.AppModel.setProperty(sPath + "/STOCK_QNTY", "");
			this.AppModel.setProperty(sPath + "/DESCRIPTION", "");
			this.AppModel.setProperty(sPath + "/SHARES", "");
			this.AppModel.setProperty(sPath + "/BIZ_EXP_AMT", "");
		},
		onChangePropertyUsage: function (oEvent) {
			this.changeVState(oEvent);
			this.lastSuccessRun = new Date();
			var selectedKey = (oEvent && oEvent instanceof Object) ? oEvent.getSource().getProperty("selectedKey") : oEvent;
			this._fnLevyPercent(selectedKey);
		},
		_fnLevyPercent: function (selectedKey) {
			var levyList = this.AppModel.getProperty("/levyList");
			var percentValue = "";
			jQuery.sap.each(levyList, function (l, levy) {
				if (levy.CONFIG_KEY === selectedKey) {
					percentValue = parseFloat(levy.REFERENCE_VALUE);
				}
			});
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/LEVY_PERCENT", percentValue);
		},
		onEditToggleButtonPress: function () {
			var oObjectPage = this.getView().byId("ObjectPageLayout"),
				bCurrentShowFooterState = oObjectPage.getShowFooter();
			oObjectPage.setShowFooter(!bCurrentShowFooterState);
		},

		handleFullScreen: function () {
			this.runAutoSave = false;
			this.oRouter.navTo("detail", {
				layout: "MidColumnFullScreen",
				project: this._project
			});
		},

		handleExitFullScreen: function () {
			this.runAutoSave = false;
			this.oRouter.navTo("detail", {
				layout: "TwoColumnsBeginExpanded",
				project: this._project
			});
		},

		handleClose: function () {
			var isLocked = this.AppModel.getProperty("/isClaimLocked");
			var isSaveButtonEnabled = this.AppModel.getProperty("/showSaveButton");
			if (isLocked === false && isSaveButtonEnabled === true) {
				//Confirm user to save before closing
				this.confirmPopUpToSaveBeforeClose();
			} else {
				this.onClose();
			}

		},

		confirmPopUpToSaveBeforeClose: function () {
			var that = this;
			this.AppModel.setProperty("/onCloseViewIsSave", '');
			MessageBox.confirm("Do you want to save before exiting?", {
				title: "Confirmation",
				actions: [sap.m.MessageBox.Action.YES,
					sap.m.MessageBox.Action.NO
				],
				emphasizedAction: sap.m.MessageBox.Action.OK,
				onClose: function (oAction) {
					if (oAction === "YES") {
						var saveSource = 'onCloseSaveCall';
						that.AppModel.setProperty("/oSourceCall", 'onCloseSaveCall');
						that.onPressSaveDraftRequest(saveSource, null, true);
						that.AppModel.setProperty("/onCloseViewIsSave", 'Y');
						// that.onClose();
					} else {
						that.onClose();
						that.AppModel.setProperty("/onCloseViewIsSave", 'N');
					}
				}
			});
		},

		onClose: function () {
			this._fnClearLocal();
			if (this.viaInbox) {
				Utility._fnCrossAppNavigationToInbox();
			} else if (this.viaClaimReport) {
				Utility._fnCrossAppNavigationToReport();
			} else if (this.viaClaimofn) {
				Utility._fnCrossAppNavigationToofn();
			} else {
				var AppModel = this.AppModel.getProperty("/");
				RequestLockHelper._handleLocking(this, this.getI18n("ClaimDetail.UnLock"), AppModel.cwsRequest.createCWSRequest.REQ_UNIQUE_ID,
					Utility._fnHandleStaffId(this),
					function (oResponse) {

					}.bind(this));
				this.runAutoSave = false; //stop auto save	
				this.AppModel.setProperty("/cwsRequest/createCWSRequest", {});
				var sNextLayout = this.oModel.getProperty("/actionButtonsInfo/midColumn/closeColumn");
				this.oRouter.navTo("master", {
					layout: sNextLayout
				}, true);
			}
		},

		onExit: function () {
			this.runAutoSave = false; //stop auto save
			if ((this.viaRequestorForm || this.viaInbox) && !this.firstTimeUnlockRequest && this.unLockstop) {
				this._fnRequestLockHandling();
			}
		},
		_fnRequestLockHandling: function () {
			if (this.AppModel) {
				var AppModel = this.AppModel.getProperty("/");
				RequestLockHelper._handleLocking(this, this.getI18n("ClaimDetail.UnLock"), AppModel.cwsRequest.createCWSRequest.REQ_UNIQUE_ID,
					Utility._fnHandleStaffId(this),
					function (oData) {
						this.oRouter.getRoute("master").detachPatternMatched(this._onProductMatched, this);
						this.oRouter.getRoute("detail").detachPatternMatched(this._onProductMatched, this);
					}.bind(this));
			}
		},

		onPressValidateClaim: function (oEvent) {
			this.showBusyIndicator();
			//this.aSaveObj = this.getSaveObject(saveOrSubmit);
			var oReturnValidation = validation._fnSubmitValidation(this);
			if (oReturnValidation.hasValidationError) {
				MessageBox.error("Validation failed. Please check Error List for details.");
				this.hideBusyIndicator();
				return;
			} else {
				this.handleValidation();
			}
		},
		handleValidation: function () {
			var saveOrSubmit = 'Submit';
			this.aSaveObj = this.getSaveObject(saveOrSubmit);
			Utility._fnValidateClaim(this, function (oData) {
				if (!oData.getParameter("success")) {
					MessageBox.error(JSON.parse(oData.getParameter("errorobject").responseText).message);
				} else if (oData.getParameter("success")) {
					var oResponse = oData.getSource().getProperty("/");
					if (oResponse.error) {
						if (oResponse.claimDataResponse.eclaimsData[0].ERROR_STATE) {
							this.AppModel.setProperty("/cwsRequest/createCWSRequest/singleRequestErrorMessages", oResponse.claimDataResponse.eclaimsData[
								0].validationResults);
							MessageBox.error(oResponse.message);
						}
					} else {
						MessageToast.show(this.getI18n("ValidationSuccessfulMessage"));
					}
				}
				this.hideBusyIndicator();
			}.bind(this));
		},

		onPressErrorMessages: function (oEvent) {
			var oView = this.getView();
			if (!this._pMessagePopover) {
				this._pMessagePopover = sap.ui.xmlfragment("CwsMessagePopOver",
					"nus.edu.sg.cwsnedapwrequest.view.fragments.detaillayout.SingleRequestErrorMessagesPopover", this);
				oView.addDependent(this._pMessagePopover);
			}
			var oSourceControl = oEvent ? oEvent.getSource() : this.getUIControl("cwsErrorMessagesId");
			// this._pMessagePopover.openBy(oSourceControl);
			setTimeout(function () {
				this._pMessagePopover.openBy(oSourceControl);
			}.bind(this), 100);
		},
		handleDeleteAttachment: function (oEvent) {
			this.lastSuccessRun = new Date();
			try {
				this.showBusyIndicator();
				var oList = oEvent.getSource(),
					oItem = oEvent.getParameter("listItem"),
					sPath = oItem.getBindingContext("AppModel").getPath();
				var oAttachment = this.AppModel.getProperty(sPath);
				//fetch rate Type and rate Amount 
				var draftId = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID");
				var oProcessCode = this.AppModel.getProperty("/cwsRequest/createCWSRequest/PROCESS_CODE");

				var oParameter = {
					draftId: draftId,
					attachmentId: oAttachment.ATTCHMNT_ID,
					processCode: oProcessCode
				};

				var oHeaders = Formatter._amendHeaderToken(this);
				var serviceUrl = Config.dbOperations.deleteAttachment;
				Services._loadDataAttachment(serviceUrl, oParameter, "GET", oHeaders, function (oData) {
					if (oData.getSource().getData().status === "S") {
						this._fnRefreshAttachment();
						this.hideBusyIndicator();
					} else {
						this.hideBusyIndicator();
						MessageBox.error(this.getI18n("AttachmentFailedToDelete"));
					}
				}.bind(this));
			} catch (oError) {
				this.hideBusyIndicator();
			}
		},
		handleDownloadPress: function (oEvent) {
			this.lastSuccessRun = new Date();
			try {
				// this.showBusyIndicator();
				var sPath = oEvent.getSource().getBindingContext("AppModel").getPath();
				var oAttachment = this.AppModel.getProperty(sPath);
				//fetch rate Type and rate Amount 
				var draftId = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID");
				var oProcessCode = this.AppModel.getProperty("/cwsRequest/createCWSRequest/PROCESS_CODE");
				var role = this.AppModel.getProperty("/userRole");

				var oParameter = {
					draftId: draftId,
					attachmentId: oAttachment.ATTCHMNT_ID,
					role: role,
					processCode: oProcessCode
				};

				var oHeaders = Formatter._amendHeaderToken(this);
				var serviceUrl = Config.dbOperations.fetchAttachment;
				Services._loadDataAttachment(serviceUrl, oParameter, "GET", oHeaders, function (oData) {
					if (oData.getSource().getData().status === "S") {
						this._fnDownloadFile(oData.getSource().getData().attachmentFiles);
						this.hideBusyIndicator();
					} else {
						this.hideBusyIndicator();
						MessageBox.error(this.getI18n("AttachmentFailedToDownload"));
					}
				}.bind(this));
			} catch (oError) {
				this.hideBusyIndicator();
			}

		},
		_fnDownloadFile: function (aFiles) {
			if (aFiles.length > 0) {
				var anchDownlaod = document.createElement("a");
				anchDownlaod.href = "data:" + aFiles[0].contentType + ";base64," + aFiles[0].docContent;
				anchDownlaod.download = aFiles[0].docName;
				// anchDownlaod.target = "_blank";
				// window.open(anchDownlaod.href, '_blank');
				anchDownlaod.click();
			} else {
				return MessageBox.error("No files available for download.");
			}

		},
		openAttachment: function (oEvent) {
			this.lastSuccessRun = new Date();
			try {
				// this.showBusyIndicator();
				var sPath = oEvent.getSource().getBindingContext("AppModel").getPath();
				var oAttachment = this.AppModel.getProperty(sPath);
				//fetch rate Type and rate Amount 
				var draftId = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID");
				var role = this.AppModel.getProperty("/userRole");
				var oProcessCode = this.AppModel.getProperty("/cwsRequest/createCWSRequest/PROCESS_CODE");

				var oParameter = {
					draftId: draftId,
					attachmentId: oAttachment.ATTCHMNT_ID,
					role: role,
					processCode: oProcessCode
				};

				var oHeaders = Formatter._amendHeaderToken(this);
				var serviceUrl = Config.dbOperations.fetchAttachment;
				Services._loadDataAttachment(serviceUrl, oParameter, "GET", oHeaders, function (oData) {
					if (oData.getSource().getData().status === "S") {
						this._fnOpenFile(oData.getSource().getData().attachmentFiles);
						this.hideBusyIndicator();
					} else {
						this.hideBusyIndicator();
						MessageBox.error(this.getI18n("AttachmentFailedToDownload"));
					}
				}.bind(this));
			} catch (oError) {
				this.hideBusyIndicator();
			}
		},
		_fnOpenFile: function (aFiles) {
			if (aFiles.length > 0) {
				// var anchDownlaod = document.createElement("a");
				var href = "data:" + aFiles[0].contentType + ";base64," + aFiles[0].docContent;
				const byteCharacters = atob(aFiles[0].docContent);
				const byteArrays = [];

				for (let offset = 0; offset < byteCharacters.length; offset += 1024) {
					const slice = byteCharacters.slice(offset, offset + 1024);

					const byteNumbers = new Array(slice.length);
					for (let i = 0; i < slice.length; i++) {
						byteNumbers[i] = slice.charCodeAt(i);
					}

					const byteArray = new Uint8Array(byteNumbers);

					byteArrays.push(byteArray);
				}
				const blob = new Blob(byteArrays, {
					type: aFiles[0].contentType
				});
				const blobUrl = URL.createObjectURL(blob);

				window.open(blobUrl, '_blank');
				// anchDownlaod.click();
			} else {
				return MessageBox.error("No files available for download.");
			}
		},

		onStaffphotoLoad: function () {
			try {
				var oCont = Services.fetchUserImageAsync(this, this.AppModel.getProperty("/loggedInUserStfNumber"));
				this.AppModel.setProperty("/oImageRemark", "data:image/png;base64," + oCont[0].photo);
				if (this.AppModel.getProperty("/cwsRequest/createCWSRequest/REMARKS") && this.AppModel.getProperty(
						"/cwsRequest/createCWSRequest/REMARKS").length > 0) {
					$.each(this.AppModel.getProperty("/cwsRequest/createCWSRequest/REMARKS"), function (idx, obj) {
						if (!obj.staffPhoto) {
							var oCont = Services.fetchUserImageAsync(this, obj.STAFF_ID);
							obj.staffPhoto = "data:image/png;base64," + oCont[0].photo;
						}
					}.bind(this));
				}
			} catch (oError) {

			}
			if (this.AppModel.getProperty("/cwsRequest/createCWSRequest/REMARKS") && this.AppModel.getProperty(
					"/cwsRequest/createCWSRequest/REMARKS").length > 0) {
				var oDate = this.AppModel.getProperty("/cwsRequest/createCWSRequest/MODIFIED_ON");
				var oStatus = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_STATUS")
				$.each(this.AppModel.getProperty("/cwsRequest/createCWSRequest/REMARKS"), function (idx, obj) {

					if ((new Date(obj.REMARKS_UPDATE_ON) > new Date(oDate)) || (oStatus === "31" || oStatus === "44" || oStatus === "45" ||
							oStatus === "46")) {
						obj.oVisible = true;
					} else {
						obj.oVisible = false;
					}
				}.bind(this));
			}
		},
		onPressRequestHistory: function (oEvent) {
			this.lastSuccessRun = new Date();
			var oView = this.getView();
			var oRqstid = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQUEST_ID"),
				oUniqueid = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REQ_UNIQUE_ID");
			var sUrl = Config.dbOperations.requestDetails;
			if (oRqstid && oUniqueid) {
				sUrl = sUrl + "?requestUniqueId=" + oUniqueid + "&requestId=" + oRqstid;
				var oHeaders = Formatter._amendHeaderToken(this);
				var oRqstmodel = new JSONModel();
				oRqstmodel.loadData(sUrl, null, null, "GET", null, null, oHeaders);
				// Begin of change - CW0153 - Clear the request history to have recent request data.
				this.AppModel.setProperty("/oRequestHistory", []);
				// End of change - CW0153 - Clear the request history to have recent request data.
				oRqstmodel.attachRequestCompleted(function (oResponse) {
					if (oResponse.getSource().getData().length > 1) {
						this.AppModel.setProperty("/oRequestHistory", oResponse.getSource().getData());
						this.AppModel.setProperty("/showHistoryButton", true);
						this._fnRefreshAttachment();
						this.fnHandlechangeRequest();
					} else {
						this.AppModel.setProperty("/oRequestHistory", []);
						this.AppModel.setProperty("/showHistoryButton", false);
					}
				}.bind(this));
			}
			if (oEvent) {
				var oButton = oEvent.getSource();
				if (!this._pPopover) {
					this._pPopover = Fragment.load({
						id: oView.getId(),
						name: "nus.edu.sg.cwsnedapwrequest.view.fragments.HistoryPopup",
						controller: this
					}).then(function (oPopover) {
						oView.addDependent(oPopover);
						return oPopover;
					}.bind(this));
				}
				this._pPopover.then(function (oPopover) {
					oPopover.openBy(oButton);
				});
			}
		},

		handleCloseButton: function (oEvent) {
			this.byId("myPopover").close();
		},

		onPressDeleteRemark: function (oEvent) {
			this.lastSuccessRun = new Date();
			var CwsSrvModel = this.oOwnerComponent.getModel("CwsSrvModel");
			var oPath = oEvent.getSource().getBindingContext("AppModel").getPath();
			var idx = Number(oPath.replace(/^\D+/g, ""));
			var remarksId = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REMARKS")[idx].ID;
			if (remarksId) {
				Services._loadDataUsingJsonModel(this, Config.dbOperations.deleteRemarks + "('" + remarksId + "')", null, "DELETE", function (
					oData) {
					this._fnRemoveRemarks(idx);
				}.bind(this));
			} else {
				this._fnRemoveRemarks(idx);
			}
		},

		_fnRemoveRemarks: function (idx) {
			var remarksList = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REMARKS");
			remarksList.splice(idx, 1);
			this.AppModel.setProperty("/cwsRequest/createCWSRequest/REMARKS", remarksList);
		},

		onPressEditRemark: function (oEvent) {
			this.lastSuccessRun = new Date();
			var oPath = oEvent.getSource().getBindingContext("AppModel").getPath();
			var oIndex = Number(oPath.replace(/^\D+/g, ""));
			var oRemarks = this.AppModel.getProperty("/cwsRequest/createCWSRequest/REMARKS");

			if (!this.oRejectDialog) {
				this.oRejectDialog = new sap.m.Dialog({
					title: "Edit Remarks",
					type: sap.m.DialogType.Message,
					content: [
						new sap.m.TextArea("rejectionNote", {
							width: "100%",
							placeholder: "Enter Remarks",
							liveChange: function (oEvent) {
								var sText = oEvent.getParameter("value");
								this.oRejectDialog.getBeginButton().setEnabled(sText.length > 0);
							}.bind(this)
						})
					],
					beginButton: new sap.m.Button({
						type: sap.m.ButtonType.Emphasized,
						text: "Save",
						press: function () {
							var sText = sap.ui.getCore().byId("rejectionNote").getValue();
							this.AppModel.getProperty("/cwsRequest/createCWSRequest/REMARKS")[oIndex].REMARKS = sText;
							this.AppModel.refresh(true);
							sap.ui.getCore().byId("rejectionNote").setValue();
							this.oRejectDialog.close();
						}.bind(this)
					}),
					endButton: new sap.m.Button({
						text: "Cancel",
						press: function () {
							sap.ui.getCore().byId("rejectionNote").setValue();
							this.oRejectDialog.close();
						}.bind(this)
					})
				});
				sap.ui.getCore().byId("rejectionNote").setValue(oRemarks[oIndex].REMARKS);
			} else {
				this.oRejectDialog.getBeginButton().setEnabled(true);
				sap.ui.getCore().byId("rejectionNote").setValue(oRemarks[oIndex].REMARKS);
			}

			this.oRejectDialog.open();
		},

		_formatErrorList: function (type, sColumnName, message) {
			var messageObj = {};
			messageObj.type = type;
			messageObj.sTitle = sColumnName;
			messageObj.title = sColumnName;
			messageObj.state = type;
			messageObj.message = message;

			return messageObj;
		}
	});
});