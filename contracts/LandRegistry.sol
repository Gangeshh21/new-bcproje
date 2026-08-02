// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract LandRegistry {

    enum Status {
        Active,
        CorrectionPending,
        Corrected
    }

    struct LandRecord {
        uint256 id;
        address owner;
        string surveyNumber;
        string area;
        string location;
        string documentHash;
        string  chameleonHash;
        string checkValue;
        Status status;
    }

    struct CorrectionRequest {
        uint256 landId;
        string newArea;
        string newLocation;
        string newDocumentHash;
        string newChameleonHash;
        string newCheckValue;

        uint256 approvalCount;
        bool executed;

        mapping(address => bool) approvedBy;
    }

    uint256 public landCount;

    uint256 public correctionCount;

    uint256 public approvalThreshold = 3;

    mapping(uint256 => LandRecord) public lands;

    mapping(uint256 => CorrectionRequest) private corrections;

    mapping(address => bool) public officials;

    address public admin;

    event LandRegistered(
        uint256 indexed landId,
        address indexed owner,
        string surveyNumber
    );

    event CorrectionRequested(
        uint256 indexed correctionId,
        uint256 indexed landId,
        address indexed owner
    );

    event CorrectionApproved(
        uint256 indexed correctionId,
        address indexed official
    );

    event CorrectionExecuted(
        uint256 indexed correctionId,
        uint256 indexed landId
    );

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin");
        _;
    }

    modifier onlyOfficial() {
        require(officials[msg.sender], "Not official");
        _;
    }

    constructor(
        address[] memory _officials
    ) {

        admin = msg.sender;

        for(uint i = 0; i < _officials.length; i++){

            officials[_officials[i]] = true;

        }

    }

    function registerLand(

        string memory surveyNumber,

        string memory area,

        string memory location,

        string memory documentHash,

        string memory chameleonHash,

        string memory checkValue

    )

    public

    {

        landCount++;

        lands[landCount] = LandRecord({

            id: landCount,

            owner: msg.sender,

            surveyNumber: surveyNumber,

            area: area,

            location: location,

            documentHash: documentHash,

            chameleonHash: chameleonHash,

            checkValue: checkValue,

            status: Status.Active

        });

        emit LandRegistered(

            landCount,

            msg.sender,

            surveyNumber

        );

    }

    function requestCorrection(

        uint256 landId,

        string memory area,

        string memory location,

        string memory documentHash,

        string memory chameleonHash,

        string memory checkValue

    )

    public

    {

        require(

            lands[landId].owner == msg.sender,

            "Not owner"

        );

        require(

            lands[landId].status == Status.Active,

            "Already pending"

        );

        correctionCount++;

        CorrectionRequest storage c =

            corrections[correctionCount];

        c.landId = landId;

        c.newArea = area;

        c.newLocation = location;

        c.newDocumentHash = documentHash;

        c.newChameleonHash = chameleonHash;

        c.newCheckValue = checkValue;

        lands[landId].status =

            Status.CorrectionPending;

        emit CorrectionRequested(

            correctionCount,

            landId,

            msg.sender

        );

    }
        function approveCorrection(
        uint256 correctionId
    )
        public
        onlyOfficial
    {
        CorrectionRequest storage c = corrections[correctionId];

        require(!c.executed, "Already executed");

        require(
            !c.approvedBy[msg.sender],
            "Already approved"
        );

        c.approvedBy[msg.sender] = true;

        c.approvalCount++;

        emit CorrectionApproved(
            correctionId,
            msg.sender
        );

        if(c.approvalCount >= approvalThreshold){

            executeCorrection(correctionId);

        }
    }

    function executeCorrection(
        uint256 correctionId
    )
        internal
    {
        CorrectionRequest storage c = corrections[correctionId];

        require(!c.executed, "Already executed");

        LandRecord storage land = lands[c.landId];

        land.area = c.newArea;

        land.location = c.newLocation;

        land.documentHash = c.newDocumentHash;

        land.chameleonHash = c.newChameleonHash;

        land.checkValue = c.newCheckValue;

        land.status = Status.Active;
        c.executed = true;

        emit CorrectionExecuted(
            correctionId,
            c.landId
        );
    }

    function getLand(
        uint256 landId
    )
        public
        view
        returns(LandRecord memory)
    {
        return lands[landId];
    }

    function getCorrection(
        uint256 correctionId
    )
        public
        view
        returns(
            uint256,
            string memory,
            string memory,
            string memory,
            string memory,
            string memory,
            uint256,
            bool
        )
    {
        CorrectionRequest storage c = corrections[correctionId];

        return(
            c.landId,
            c.newArea,
            c.newLocation,
            c.newDocumentHash,
            c.newChameleonHash,
            c.newCheckValue,
            c.approvalCount,
            c.executed
        );
    }

    function addOfficial(
        address official
    )
        public
        onlyAdmin
    {
        officials[official] = true;
    }

    function removeOfficial(
        address official
    )
        public
        onlyAdmin
    {
        officials[official] = false;
    }

    function setApprovalThreshold(
        uint256 threshold
    )
        public
        onlyAdmin
    {
        require(
            threshold > 0,
            "Invalid threshold"
        );

        approvalThreshold = threshold;
    }
}