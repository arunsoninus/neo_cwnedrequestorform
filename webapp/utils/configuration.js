sap.ui.define([],
	function () {

		return {
			getRandomNumber: function () {
				return Math.floor(Math.random() * Math.floor(5));
			},
			taskOperations: {},
			gwTaskOperations: {},
			sfOperations: {},
			processOperations: {},
			dbOperations: {
				authorizeToken: "/tokenauthorize?username=",
				userDetails: "/rest/utils/getUserDetails",
				fetchPhotoUser: "/rest/photo/api",
				fetchFilterLookup: "/rest/eclaims/filter",
				taskProcessHistory: "/rest/inbox/getProcessTrackerDetails?draftId=",
				taskProcessHistoryNew: "/rest/inbox/getProcessTrackerForNewNChangeRequests?draftId=",
				metadataClaims: "/odata/eclaims",
				requestViewCount: "/CwsRequestViews/$count",
				cwsAppConfigs: "/CwsAppConfigs",
				statusConfig: "/StatusConfigs",
				chrsJobInfo: "/ChrsJobInfos",
				fetchClaimType: "/rest/eclaims/fetchClaimTypes?staffId=",
				fetchDraftClaim: "/rest/eclaims/draftEclaimData",
				saveCwRequest: "/rest/cw/singleRequestCreation",
				requestLock: "/rest/eclaims/requestLock",
				deleteLock: "/rest/eclaims/deleteLock",
				deleteReqUrl: "/rest/cw/delete/cwRequest",
				deleteRemarks: "/odata/eclaims/RemarksDatas",
				deleteRemarksCustom: "/rest/utils/remarksData/deleteEntry",
				uploadAttachment: "/rest/attachments/cwUploadAttachment",
				deleteAttachment: "/rest/attachments/deleteAttachment",
				fetchAttachment: "/rest/attachments/fetchAttachment",
				syncAttachment: "/rest/attachments/syncAttachmentsForRequest",
				utilizationDays: "/rest/cw/totalUtilization",
				massUpload: "/rest/cw/massCwRequestsCreation",
				oPaymentList: "/rest/opwn/populatePaymentList",
				requestDetails: "/rest/cw/requestStatusDetails",
				authorizeTokenNew: "/tokenauthorize",
				deleteMassAttachment: "/rest/attachments/deleteAttachmentById",
				massUploadAttach: "/rest/attachments/uploadZipAttachmentUpload",
				userWorkFlow: "/rest/cw/userWorkFlow", //Workflow Rest Service
				fetchTaskAgent: "/rest/inbox/workFlowUserDetails",
				weekendValidateUrl : "/rest/utils/validateWorkingHours"
			}

		};
	});